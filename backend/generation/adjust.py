"""Quick adjustments of a saved card: one text call on the fast model, validated with no revision, and
saved as a new version with the usage of every attempt.

Details: specs/plan.md, sections 5, 6 and 9.2 (RN-09, RN-10, RN-23, RN-24, RN-25).
"""

from typing import Any

from django.db import OperationalError, transaction

# Modules, not functions, are imported where a test replaces the function.
from cards import selectors, services
from cards.models import Card, CardVersion
from core.errors import (
    CARD_CHANGED_MESSAGE,
    CARD_NOT_FOUND_MESSAGE,
    CODE_CARD_CHANGED,
    CODE_NOT_FOUND,
    MappedError,
    database_busy_error,
)
from generation import text
from generation.prompts import ADJUSTMENT_KINDS, adjust_message, load_prompt
from generation.schemas import ADJUSTED_CARD_SCHEMA, ADJUSTED_CARD_WITH_NOTES_SCHEMA
from providers.base import TextAdapter, Usage
from validators import validate

# The text fields the model receives and writes again; the mana value is computed when saved (spec RN-17).
_CARD_FIELDS = ("name", "mana_cost", "type_line", "rules_text", "power", "toughness")
_ANSWER_FIELDS = (*_CARD_FIELDS, "rationale", "power_indicator", "power_justification")


def quick_adjust(owner, card_id, kind: str, based_on: int) -> Card:
    """Apply one adjustment of ADJUSTMENT_KINDS to the current version and save the result (see spec RN-24).

    `based_on` is the version number the person started from: a card changed since then is refused
    with `card_changed`, before the call when already known and again when saving (see spec RN-25).
    A provider error is raised as is. On any failure no version is saved, and every attempt sent is
    recorded under the owner and the card (see spec RN-09, RN-10).
    """
    if kind not in ADJUSTMENT_KINDS:
        raise ValueError("Unknown adjustment kind.")
    card = selectors.get_card(owner, card_id)
    if card is None or card.current_version is None:
        raise MappedError(CODE_NOT_FOUND, CARD_NOT_FOUND_MESSAGE)
    current = card.current_version
    # Refused before the call too, so a change already saved costs no provider call.
    if current.number != based_on:
        raise MappedError(CODE_CARD_CHANGED, CARD_CHANGED_MESSAGE)

    # Quick adjustments use the fast text model when one is set (spec RN-05).
    step = text.step_adapter(fast=True)
    usage = text.UsageLog(owner, provider=step.provider, card=card)
    try:
        data, _ = usage.answered(
            lambda: _adjust_call(card, current, kind, step.adapter), step.model, usage_of=lambda answer: answer[1]
        )
        fields = _adjusted_fields(card, current, data)
        # The version and its usage are saved together; a refused save leaves the usage to write_unsaved.
        with transaction.atomic():
            services.save_version(card, based_on=based_on, **fields)
            for record in usage.fields():
                services.record_usage(owner, card=card, direct=True, **record)
        usage.saved()
    except OperationalError as error:
        # A busy database would refuse the fallback writes too.
        if database_busy_error(error) is not None:
            usage.saved()
        raise
    finally:
        usage.write_unsaved()
    return card


def _adjust_call(card: Card, current: CardVersion, kind: str, adapter: TextAdapter) -> tuple[dict[str, Any], Usage]:
    """The adjustment call with the system prompt of the draft, so its prefix is shared (plan section 9.2)."""
    request = {
        "idea": card.idea,
        "color_identity": list(card.requested_color_identity),
        "power_level": card.power_level,
    }
    # 0 means none, as in the card schema.
    fields = {name: getattr(current, name) for name in _CARD_FIELDS}
    fields["starting_loyalty"] = current.starting_loyalty or 0
    message = adjust_message(request, current.design_intent, current.comparables, fields, kind)
    schema = ADJUSTED_CARD_WITH_NOTES_SCHEMA if current.design_notes else ADJUSTED_CARD_SCHEMA
    data, usage = adapter.complete_json(
        load_prompt("card"), [{"role": "user", "content": message}], schema, **text.STEP_CALLS["adjust"]
    )
    text.check_schema(data, schema, usage)
    return data, usage


def _adjusted_fields(card: Card, current: CardVersion, data: dict[str, Any]) -> dict[str, Any]:
    """The new version's fields: the answer validated, the rest kept from the current version.

    The power indicator is reassessed, so both possibly-outdated marks are cleared (see spec RN-23).
    The design intent, the comparables and the rarity stay the card's (see spec RN-13, Concepts).
    """
    fields = {name: data[name] for name in _ANSWER_FIELDS}
    fields["starting_loyalty"] = data["starting_loyalty"] if data["starting_loyalty"] > 0 else None
    fields["rarity"] = current.rarity
    checked = validate(
        {name: fields[name] for name in (*_CARD_FIELDS, "starting_loyalty", "rarity")},
        None,
        {"requested_color_identity": list(card.requested_color_identity), "idea": card.idea},
    )
    return dict(
        fields,
        design_intent=current.design_intent,
        comparables=current.comparables,
        design_notes=data.get("design_notes", ""),
        design_notes_outdated=False,
        power_outdated=False,
        origin=CardVersion.Origin.ADJUSTED,
        status=checked.status,
        validation=checked.to_dict(),
        # A failed automatic revision is shown only while its version is current (see spec RN-15).
        revision_failure=None,
    )
