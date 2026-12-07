"""Text generation: design intent and search plan, retrieval of candidates, the card draft, one
revision when the draft is rejected, and saving the card with the usage of every answered call.

Details: specs/plan.md, sections 5, 9.1, 9.2 and 11 (RN-09, RN-10, RN-14, RN-15, RN-53, RN-55).
"""

import json
import re
from collections.abc import Callable, Mapping
from dataclasses import asdict, dataclass
from typing import Any

from django.db import OperationalError

# Modules, not functions, are imported where a test replaces the function.
from catalog import selectors
from cards import services
from cards.models import Card, CardVersion
from core.config import get_config
from core.errors import database_busy_error
from generation.prompts import candidate_alias, draft_message, load_prompt, request_message, revision_message
from generation.schemas import CARD_SCHEMA, CARD_WITH_NOTES_SCHEMA, DESIGN_SCHEMA
from providers import factory
from providers.base import EFFORT_DEFAULT, EFFORT_LOW, TextAdapter, Usage
from providers.errors import InvalidResponse, ProviderError, message_for
from providers.schema import validate_json
from validators import validate


# Effort hint and output token limit of each provider call, keyed by its prompt (plan section 9.2).
# The limits leave room for reasoning tokens; reaching one is an InvalidResponse.
STEP_CALLS = {
    "design": {"effort": EFFORT_LOW, "max_output_tokens": 8_000},
    "draft": {"effort": EFFORT_DEFAULT, "max_output_tokens": 16_000},
    "revision": {"effort": EFFORT_LOW, "max_output_tokens": 12_000},
    "adjust": {"effort": EFFORT_LOW, "max_output_tokens": 12_000},
}

# How many related cards the draft call receives per generation effort (see spec RN-53).
CANDIDATE_LIMITS = {
    Card.GenerationEffort.LOW: 8,
    Card.GenerationEffort.MEDIUM: 20,
    Card.GenerationEffort.HIGH: 40,
}

# The rarity of a new card follows its power level (spec, Concepts).
RARITY_BY_POWER_LEVEL = {"casual": "common", "medium": "rare", "strong": "mythic"}

# The named steps a generation reports as each starts (see spec RN-55), with its progress.
STEP_DESIGN = "design"
STEP_SEARCH = "search"
STEP_DRAFT = "draft"
STEP_VALIDATION = "validation"
STEP_REVISION = "revision"
STEP_PROGRESS = {STEP_DESIGN: 0.05, STEP_SEARCH: 0.25, STEP_DRAFT: 0.3, STEP_VALIDATION: 0.75, STEP_REVISION: 0.8}


def _effort(request: Mapping[str, Any]) -> str:
    return request.get("generation_effort", Card.GenerationEffort.MEDIUM)


@dataclass(frozen=True)
class DesignStep:
    """The design intent and search plan of the first call, the candidates found and the call's usage."""

    design_intent: str
    search_plan: dict[str, Any]
    candidates: list[dict[str, Any]]
    usage: Usage


def plan_card(request: Mapping[str, Any], adapter: TextAdapter) -> DesignStep:
    """Ask for the design intent and search plan, then search the catalog with it (see spec RN-12).

    `request` holds `idea`, `color_identity`, `power_level` and, optionally, `generation_effort`
    (medium when absent), which sets how many candidates are kept (see spec RN-53). Provider errors,
    including InvalidResponse for an answer off DESIGN_SCHEMA, propagate before any search.
    """
    data, usage = design_call(request, adapter)
    return search_candidates(request, data, usage)


def design_call(request: Mapping[str, Any], adapter: TextAdapter) -> tuple[dict[str, Any], Usage]:
    """The design call alone: its answer, checked against DESIGN_SCHEMA, and its usage."""
    message = request_message(request["idea"], request["color_identity"], request["power_level"])
    data, usage = adapter.complete_json(
        load_prompt("design"), [{"role": "user", "content": message}], DESIGN_SCHEMA, **STEP_CALLS["design"]
    )
    check_schema(data, DESIGN_SCHEMA, usage)
    return data, usage


def search_candidates(request: Mapping[str, Any], data: dict[str, Any], usage: Usage) -> DesignStep:
    """The design step built from a design answer, with the first candidates its search plan finds for the effort."""
    plan = data["search_plan"]
    # The identity and power level come from the request, never from the model.
    filters = {
        "color_identity": list(request["color_identity"]),
        "power_level": request["power_level"],
        "roles": list(plan["roles"]),
        "card_types": list(plan["card_types"]),
        "mana_value_min": plan["mana_value_min"],
        "mana_value_max": plan["mana_value_max"],
    }
    found = selectors.search_cards(" ".join(plan["keywords"]), filters)
    candidates = list(found)[: CANDIDATE_LIMITS[_effort(request)]]
    return DesignStep(design_intent=data["design_intent"], search_plan=plan, candidates=candidates, usage=usage)


@dataclass(frozen=True)
class Draft:
    """The card of a draft or revision call, its comparables left after the discard, the design intent,
    the call's usage and the conversation so far (the call's messages and its answer)."""

    name: str
    mana_cost: str
    type_line: str
    rules_text: str
    power: str
    toughness: str
    starting_loyalty: int | None
    rarity: str
    rationale: str
    design_notes: str
    comparables: list[dict[str, str]]
    power_indicator: str
    power_justification: str
    design_intent: str
    usage: Usage
    messages: list[dict[str, str]]


_ANSWER_FIELDS = (
    "name",
    "mana_cost",
    "type_line",
    "rules_text",
    "power",
    "toughness",
    "rationale",
    "power_indicator",
    "power_justification",
)


def card_schema(request: Mapping[str, Any]) -> dict[str, Any]:
    """The card schema of the draft and the revision; only high effort asks for design notes (see spec RN-53)."""
    return CARD_WITH_NOTES_SCHEMA if _effort(request) == Card.GenerationEffort.HIGH else CARD_SCHEMA


def draft_card(request: Mapping[str, Any], design: DesignStep, adapter: TextAdapter) -> Draft:
    """Write the card from the request, the design intent and the candidates (see spec RN-12, RN-13, RN-22).

    Cited comparables not among the legal candidates are discarded; none left
    raises InvalidResponse with the draft usage. The power indicator is kept as the model gave it.
    """
    messages = [{"role": "user", "content": draft_message(request, design.design_intent, design.candidates)}]
    return _card_call(adapter, request, "draft", messages, design)


def revise_card(
    request: Mapping[str, Any], design: DesignStep, draft: Draft, causes: list[str], adapter: TextAdapter
) -> Draft:
    """Rewrite a rejected draft as a whole card, the design intent kept (see spec RN-15).

    The messages repeat the draft's conversation, so the provider can serve that prefix from its
    cache, then add the causes. Its comparables are checked as the draft's are; none left raises
    InvalidResponse with the revision usage.
    """
    messages = [*draft.messages, {"role": "user", "content": revision_message(causes)}]
    return _card_call(adapter, request, "revision", messages, design)


def _card_call(
    adapter: TextAdapter,
    request: Mapping[str, Any],
    step: str,
    messages: list[dict[str, str]],
    design: DesignStep,
) -> Draft:
    schema = card_schema(request)
    data, usage = adapter.complete_json(load_prompt("card"), messages, schema, **STEP_CALLS[step])
    check_schema(data, schema, usage)
    comparables = kept_comparables(data["comparables"], design.candidates)
    if not comparables:
        # No ids or names in the text: they are the provider's output.
        raise InvalidResponse("The provider answer cited no comparable from the search results.", usage=usage)
    answer = {"role": "assistant", "content": json.dumps(data, ensure_ascii=False)}
    fields = {field: data[field] for field in _ANSWER_FIELDS}
    for field in _PROSE_FIELDS:
        fields[field] = without_aliases(fields[field])
    return Draft(
        **fields,
        starting_loyalty=data["starting_loyalty"] if data["starting_loyalty"] > 0 else None,
        # The model is never asked for the rarity (spec, Concepts).
        rarity=RARITY_BY_POWER_LEVEL[request["power_level"]],
        design_notes=without_aliases(data.get("design_notes", "")),
        comparables=comparables,
        design_intent=design.design_intent,
        usage=usage,
        messages=[*messages, answer],
    )


# The prose fields shown to the person; a candidate alias written into them is internal and is removed.
_PROSE_FIELDS = ("rationale", "power_justification")
_ALIAS_IN_PROSE = re.compile(r"\s*\(\s*c\d+\s*\)")


def without_aliases(text: str) -> str:
    """The text with every parenthesized candidate alias, such as " (c6)", removed."""
    return _ALIAS_IN_PROSE.sub("", text)


def kept_comparables(cited: list[dict[str, str]], candidates: list[dict[str, Any]]) -> list[dict[str, str]]:
    """The cited comparables whose alias names a legal candidate, in the cited order (see spec RN-12, CA-56).

    Each one is kept as {oracle_id, name, role}, the id and name taken from the candidate.
    """
    legal = {
        candidate_alias(index): candidate
        for index, candidate in enumerate(candidates)
        if not candidate["counterexample"]
    }
    kept = []
    seen = set()
    for comparable in cited:
        candidate = legal.get(comparable["alias"])
        if candidate is None or comparable["alias"] in seen:
            continue
        seen.add(comparable["alias"])
        kept.append({"oracle_id": str(candidate["oracle_id"]), "name": candidate["name"], "role": comparable["role"]})
    return kept


def check_schema(data: Any, schema: dict[str, Any], usage: Usage) -> None:
    # Adapters already check the schema; checked again so no adapter bug lets bad data through.
    if validate_json(data, schema):
        raise InvalidResponse("The provider answer did not match the requested format.", usage=usage)


@dataclass(frozen=True)
class RevisionFailure:
    """Why the automatic revision call failed: an error code of plan section 6 and its fixed message."""

    code: str
    message: str


@dataclass(frozen=True)
class GenerationOutcome:
    """The saved card and, when its automatic revision failed, that failure (spec RN-15)."""

    card: Card
    revision_failure: RevisionFailure | None = None


def generate_card(owner, request: Mapping[str, Any]) -> Card:
    """The card saved by run_generation()."""
    return run_generation(owner, request).card


def run_generation(owner, request: Mapping[str, Any], report: Callable[..., None] | None = None) -> GenerationOutcome:
    """Design, draft, validate, revise once when rejected, and save one card (see spec RN-14, RN-15).

    `report(progress, step)` is the job's report function; each step of STEP_PROGRESS is reported
    as it starts (see spec RN-55). A failure of the design or the draft call, a refusal included,
    saves no card and is raised again (see spec RN-10). Every call the provider answered is
    recorded, whatever happens after it (see spec RN-09).
    """
    # The design call uses the fast text model when one is set; the draft and the revision the main one (spec RN-05).
    main, fast = step_adapter(fast=False), step_adapter(fast=True)
    usage = UsageLog(owner, provider=main.provider)
    try:
        # The card and its usage records are saved together inside _generate.
        return _generate(owner, request, main, fast, usage, report or _no_report)
    except OperationalError as error:
        # A busy database would refuse the fallback writes too: the job ends with database_busy and records nothing.
        if database_busy_error(error) is not None:
            usage.saved()
        raise
    finally:
        # Without a card, the answered calls are still recorded on their own.
        usage.write_unsaved()


@dataclass(frozen=True)
class StepAdapter:
    """The adapter of a step, with the provider and model its usage records name (see spec RN-09)."""

    adapter: TextAdapter
    provider: str
    model: str


def step_adapter(fast: bool) -> StepAdapter:
    result = factory.text_adapter(fast=fast)
    if result.adapter is None:
        raise RuntimeError("A text step needs a text adapter; the configuration is checked before it runs.")
    if result.provider is None:
        # An adapter result with no provider (the test fake) falls back to the configuration.
        config = get_config()
        model = (config.llm_model_fast or config.llm_model) if fast else config.llm_model
        return StepAdapter(adapter=result.adapter, provider=config.llm_provider, model=model)
    return StepAdapter(adapter=result.adapter, provider=result.provider, model=result.model)


def _no_report(progress: float, step: str | None = None) -> None:
    return None


def _generate(
    owner,
    request: Mapping[str, Any],
    main: StepAdapter,
    fast: StepAdapter,
    usage: "UsageLog",
    report: Callable[..., None],
) -> GenerationOutcome:
    validator_request = {"requested_color_identity": list(request["color_identity"]), "idea": request["idea"]}

    def step(name: str) -> None:
        report(STEP_PROGRESS[name], name)

    step(STEP_DESIGN)
    # The design usage is noted before the search runs, so a search failure still records it.
    data, design_usage = usage.answered(
        lambda: design_call(request, fast.adapter), fast.model, usage_of=lambda answer: answer[1]
    )
    step(STEP_SEARCH)
    design = search_candidates(request, data, design_usage)
    step(STEP_DRAFT)
    draft = usage.answered(lambda: draft_card(request, design, main.adapter), main.model)

    origin = CardVersion.Origin.GENERATED
    revision_failure = None
    step(STEP_VALIDATION)
    checked = validate(_validated_fields(draft), None, validator_request)
    if checked.causes:
        causes = [cause.message for cause in checked.causes]
        step(STEP_REVISION)
        try:
            revision = usage.answered(lambda: revise_card(request, design, draft, causes, main.adapter), main.model)
        except ProviderError as error:
            # A failed revision call, with or without an answer, keeps the rejected draft (spec RN-15).
            revision_failure = RevisionFailure(code=error.code, message=message_for(error))
        else:
            draft, origin = revision, CardVersion.Origin.REVISED
            checked = validate(_validated_fields(draft), None, validator_request)

    card = _save_card(owner, request, draft, origin, checked, usage, revision_failure)
    return GenerationOutcome(card=card, revision_failure=revision_failure)


_VALIDATED_FIELDS = ("name", "mana_cost", "type_line", "rules_text", "power", "toughness", "starting_loyalty", "rarity")


def _validated_fields(draft: Draft) -> dict[str, Any]:
    return {field: getattr(draft, field) for field in _VALIDATED_FIELDS}


def _save_card(owner, request: Mapping[str, Any], draft: Draft, origin: str, checked, usage: "UsageLog", revision_failure=None) -> Card:
    """The card with the request and its first version, written together."""
    fields = asdict(draft)
    # The services compute the mana value from the cost (spec RN-17).
    del fields["usage"], fields["messages"]
    card = services.create_card(
        owner,
        idea=request["idea"],
        requested_color_identity=request["color_identity"],
        power_level=request["power_level"],
        generation_effort=request.get("generation_effort", Card.GenerationEffort.MEDIUM),
        origin=origin,
        status=checked.status,
        validation=checked.to_dict(),
        usage=usage.fields(),
        revision_failure=None if revision_failure is None else asdict(revision_failure),
        **fields,
    )
    usage.saved()
    return card


class UsageLog:
    """The usage of every answered call of one generation, written once the card is known (see spec RN-09).

    `card` links the records left unsaved to a card that already exists, such as an adjusted one.
    """

    def __init__(self, owner, provider: str, card: Card | None = None):
        self.owner = owner
        self.provider = provider
        self.card = card
        self.entries: list[tuple[Usage, str, str]] = []

    def answered(self, step, model: str, usage_of=lambda answer: answer.usage):
        """Run one provider step on `model` and note every attempt it sent, one entry each (see spec RN-09).

        Attempts repeated after a failure are noted as failed; so is every attempt of an error that
        carries usage, with or without tokens. An error with no usage sent nothing.
        """
        try:
            answer = step()
        except ProviderError as error:
            if error.usage is not None:
                self.entries.extend((attempt, "failed", model) for attempt in error.usage.attempts())
            raise
        *failed, answered = usage_of(answer).attempts()
        self.entries.extend((attempt, "failed", model) for attempt in failed)
        self.entries.append((answered, "ok", model))
        return answer

    def fields(self) -> list[dict[str, Any]]:
        """The noted usage as record_usage() arguments, for the card's own transaction."""
        return [self._fields(*entry) for entry in self.entries]

    def saved(self) -> None:
        """The card and these records are committed; nothing is left to write."""
        self.entries = []

    def write_unsaved(self) -> None:
        entries, self.entries = self.entries, []
        if not entries:
            return
        # A card deleted while its call ran can no longer hold a record; the record is kept without it.
        card = self.card if self.card is not None and Card.objects.filter(pk=self.card.pk).exists() else None
        for entry in entries:
            services.record_usage(self.owner, card=card, **self._fields(*entry))

    def _fields(self, usage: Usage, outcome: str, model: str) -> dict[str, Any]:
        return {
            "provider": self.provider,
            "model": model,
            "input_tokens": usage.input_tokens,
            "output_tokens": usage.output_tokens,
            "seconds": usage.seconds,
            "outcome": outcome,
        }
