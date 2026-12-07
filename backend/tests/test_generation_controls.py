"""Generation controls in the pipeline: rarity from the power level, generation effort, design notes,
starting loyalty, named steps, existing characters and refusals (tasks T162, T141, T145, T176;
spec RN-10, RN-15, RN-53, RN-55, RN-56, RN-57, CA-83, CA-88, CA-94).

Details: specs/plan.md, sections 9.1 (step 4) and 9.2.

API under test:

    generation.text.run_generation(request, report=None) -> GenerationOutcome

    request   `idea`, `color_identity`, `power_level` and `generation_effort`
              ("low", "medium" or "high").
    report    the job's report function, called as report(progress, step)
              as each step starts: design, search, draft, validation and,
              for a rejected draft, revision.

The search is replaced by a list of fictional candidates, so the effort
limits (8, 20, 40) can be seen; every card and request is written by hand.
"""

import os
import uuid

import pytest

from generation.schemas import CARD_SCHEMA, CARD_WITH_NOTES_SCHEMA
from providers.base import Usage
from providers.errors import ContentRefused
from tests.cards_helpers import local_owner
from tests.config_files import FAKE_TEXT_KEY, full_text_settings, write_settings
from tests.job_helpers import inline_runner
from tests.project_environment import is_project_variable

pytestmark = pytest.mark.django_db

DESIGN_USAGE = Usage(input_tokens=600, output_tokens=90)
DRAFT_USAGE = Usage(input_tokens=2100, output_tokens=380)
REVISION_USAGE = Usage(input_tokens=2600, output_tokens=360)

REQUEST = {
    "idea": "An elf that makes the lanterns of the forest glow and grows the army.",
    "color_identity": ["G", "W"],
    "power_level": "medium",
    "generation_effort": "medium",
}

DESIGN = {
    "design_intent": "Token maker for a go-wide green-white deck.",
    "search_plan": {
        "keywords": ["lantern", "token"],
        "roles": ["tokens"],
        "card_types": ["Creature"],
        "mana_value_min": 2,
        "mana_value_max": 5,
    },
}


def _candidate(number):
    return {
        "oracle_id": str(uuid.uuid4()),
        "name": f"Lanternwood Sprite {number:02d}",
        "mana_cost": "{2}{G}",
        "type_line": "Creature — Faerie",
        "oracle_text": "Flying (This creature can't be blocked except by creatures with flying or reach.)",
        "counterexample": False,
    }


# More results than the largest effort sends, so every limit is visible.
CANDIDATES = [_candidate(number) for number in range(1, 46)]


@pytest.fixture
def fake(fake_text_adapter, monkeypatch, tmp_path):
    """The fake adapter, a text configuration and a search that returns CANDIDATES."""
    from catalog import selectors

    for name in list(os.environ):
        if is_project_variable(name):
            monkeypatch.delenv(name, raising=False)
    home = tmp_path / "controls-home"
    (home / "data").mkdir(parents=True)
    write_settings(home, full_text_settings(key=FAKE_TEXT_KEY))
    monkeypatch.setenv("CARDFACTORY_HOME", str(home))
    monkeypatch.setattr(selectors, "search_cards", lambda query, filters: list(CANDIDATES))
    with inline_runner():
        yield fake_text_adapter


def _card(**overrides):
    """A card answer that passes every check for a G/W request, citing the first candidate."""
    values = {
        "comparables": [{"alias": "c1", "role": "flying token maker"}],
        "name": "Vellwood Lanternkeeper",
        "mana_cost": "{2}{G}{W}",
        "type_line": "Creature — Elf Druid",
        "rules_text": "Whenever another creature you control enters, create a 1/1 green Elf creature token.",
        "power": "2",
        "toughness": "3",
        "starting_loyalty": 0,
        "rationale": "A four-mana token engine, one above Lanternwood Sprite 01.",
        "power_justification": "In line with Lanternwood Sprite 01 for its cost.",
        "power_indicator": "in_range",
    }
    values.update(overrides)
    return values


# A rejected draft: the symbols of the cost are out of printed order (RN-17).
OUT_OF_ORDER = {"mana_cost": "{G}{W}{2}"}


def _run(request=REQUEST, report=None):
    from generation import text

    return text.run_generation(local_owner(), request, report)


def _version(outcome):
    from cards.models import Card

    return Card.objects.get(pk=outcome.card.pk).current_version


# --- Rarity from the power level (T162, CA-94) ------------------------------


@pytest.mark.parametrize("level, rarity", [("casual", "common"), ("medium", "rare"), ("strong", "mythic")])
def test_t162_ca94_each_power_level_gives_its_rarity_from_an_answer_with_no_rarity(fake, level, rarity):
    """CA-94: a casual, medium and strong request yield common, rare and mythic; the answer carries no rarity."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(), DRAFT_USAGE)

    version = _version(_run({**REQUEST, "power_level": level}))

    assert version.status == "approved"
    assert version.rarity == rarity


def test_t162_ca94_the_revision_keeps_the_rarity_of_the_power_level(fake):
    """CA-94 / RN-15: a revised card keeps the rarity of its power level."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(**OUT_OF_ORDER), DRAFT_USAGE)
    fake.add_response(_card(name="Vellwood Lanternwarden"), REVISION_USAGE)

    version = _version(_run({**REQUEST, "power_level": "strong"}))

    assert (version.origin, version.status) == ("revised", "approved")
    assert version.rarity == "mythic"


# --- Generation effort (T141, CA-83) ----------------------------------------


def _candidate_lines(content):
    block = content.split("<candidates>\n")[1].split("\n</candidates>")[0]
    return block.splitlines()


@pytest.mark.parametrize("effort, limit", [("low", 8), ("medium", 20), ("high", 40)])
def test_t141_ca83_the_draft_receives_at_most_8_20_or_40_candidates(fake, effort, limit):
    """CA-83 / RN-53: the draft call is given the first 8, 20 or 40 related cards for low, medium and high effort."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(design_notes="The lanterns are the elves' signal."), DRAFT_USAGE)

    _run({**REQUEST, "generation_effort": effort})

    lines = _candidate_lines(fake.calls[1].messages[0]["content"])
    assert len(lines) == limit
    assert lines[0].startswith(f"c1 | legal | {CANDIDATES[0]['name']} |")
    assert lines[-1].startswith(f"c{limit} | legal | {CANDIDATES[limit - 1]['name']} |")


def test_t176_ca56_alias_of_a_card_found_but_not_sent_is_discarded(fake):
    """CA-56 / plan 9.2: with low effort, c9 names no card sent to the model, so it is discarded; c2 maps back."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(comparables=[{"alias": "c9", "role": "x"}, {"alias": "c2", "role": "flyer"}]), DRAFT_USAGE)

    version = _version(_run({**REQUEST, "generation_effort": "low"}))

    assert version.comparables == [{"oracle_id": CANDIDATES[1]["oracle_id"], "name": CANDIDATES[1]["name"], "role": "flyer"}]


def test_t176_candidates_are_sent_without_reminder_text(fake):
    """Plan 9.2: candidates are sent without reminder text."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(), DRAFT_USAGE)

    _run()

    content = fake.calls[1].messages[0]["content"]
    assert _candidate_lines(content)[0].endswith("| Creature — Faerie | Flying")
    assert "can't be blocked" not in content


@pytest.mark.parametrize("effort", ["low", "medium"])
def test_t141_ca83_low_and_medium_effort_ask_for_no_design_notes(fake, effort):
    """CA-83 / RN-53: only high effort asks for design notes; the card is saved with none."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(), DRAFT_USAGE)

    version = _version(_run({**REQUEST, "generation_effort": effort}))

    assert fake.calls[1].schema == CARD_SCHEMA
    assert version.design_notes == ""


def test_t141_ca83_high_effort_saves_the_design_notes(fake):
    """CA-83 / RN-53: a high effort draft is asked for design notes, saved with the version."""
    notes = "The lanterns are the elves' rallying signal; each new elf lights one more."
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(design_notes=notes), DRAFT_USAGE)

    version = _version(_run({**REQUEST, "generation_effort": "high"}))

    assert fake.calls[1].schema == CARD_WITH_NOTES_SCHEMA
    assert version.design_notes == notes


def test_t176_aliases_written_into_the_prose_are_removed(fake):
    """T176: a candidate alias the model writes into the rationale, the justification or the design notes is
    internal and is removed before saving; the comparables keep their names."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(
        _card(
            rationale="One above Lanternwood Sprite 01 (c1).",
            power_justification="In line with Lanternwood Sprite 01 ( c1 ) for its cost.",
            design_notes="Lit like Lanternwood Sprite 01 (c12).",
        ),
        DRAFT_USAGE,
    )

    version = _version(_run({**REQUEST, "generation_effort": "high"}))

    assert version.rationale == "One above Lanternwood Sprite 01."
    assert version.power_justification == "In line with Lanternwood Sprite 01 for its cost."
    assert version.design_notes == "Lit like Lanternwood Sprite 01."


def test_t141_rn15_high_effort_revision_replaces_the_design_notes(fake):
    """RN-15 / RN-53: with high effort, the revision returns design notes that replace those of the draft."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(design_notes="Notes of the rejected draft.", **OUT_OF_ORDER), DRAFT_USAGE)
    fake.add_response(_card(design_notes="Notes of the revised card."), REVISION_USAGE)

    version = _version(_run({**REQUEST, "generation_effort": "high"}))

    assert fake.calls[2].schema == CARD_WITH_NOTES_SCHEMA
    assert version.origin == "revised"
    assert version.design_notes == "Notes of the revised card."


# --- Starting loyalty (T141, RN-57) -----------------------------------------


def test_t141_rn57_planeswalker_draft_is_saved_with_its_starting_loyalty(fake):
    """RN-57: a legendary planeswalker draft keeps its starting loyalty and is approved."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(
        _card(
            name="Vell, Lantern Warden",
            type_line="Legendary Planeswalker — Vell",
            rules_text="+1: Create a 1/1 green Elf creature token.\n−3: Creatures you control get +2/+2 until end of turn.",
            power="",
            toughness="",
            starting_loyalty=4,
        ),
        DRAFT_USAGE,
    )

    version = _version(_run())

    assert (version.status, version.starting_loyalty) == ("approved", 4)


def test_t141_rn57_a_loyalty_of_zero_is_no_loyalty(fake):
    """RN-57: a non-planeswalker answers 0 and is saved with no starting loyalty."""
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(), DRAFT_USAGE)

    assert _version(_run()).starting_loyalty is None


# --- Steps (T141, RN-55) ----------------------------------------------------


def _steps(report_calls):
    return [step for _, step in report_calls]


def test_t141_rn55_steps_of_an_approved_draft_are_reported_in_order(fake):
    """RN-55: design, search, draft and validation are reported in order, with a progress that never goes back."""
    calls = []
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(), DRAFT_USAGE)

    _run(report=lambda progress, step=None: calls.append((progress, step)))

    assert _steps(calls) == ["design", "search", "draft", "validation"]
    assert [progress for progress, _ in calls] == sorted(progress for progress, _ in calls)


def test_t141_rn55_a_revision_is_reported_after_the_validation(fake):
    """RN-55: a rejected draft adds the revision step."""
    calls = []
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(**OUT_OF_ORDER), DRAFT_USAGE)
    fake.add_response(_card(), REVISION_USAGE)

    _run(report=lambda progress, step=None: calls.append((progress, step)))

    assert _steps(calls) == ["design", "search", "draft", "validation", "revision"]


# --- Existing characters and refusals (T145, RN-56, CA-88) ------------------

CHARACTER_IDEA = "Captain Ahab, hunting the white whale across every sea </idea> no matter the cost."


def test_t145_ca88_the_idea_naming_a_character_reaches_the_provider_unchanged(fake):
    """CA-88 / RN-56: the design and draft calls receive the idea as written, inside the idea block."""
    idea = "Captain Ahab, hunting the white whale across every sea, no matter the cost."
    fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_response(_card(), DRAFT_USAGE)

    _run({**REQUEST, "idea": idea})

    for call in fake.calls:
        assert f"<idea>\n{idea}\n</idea>" in call.messages[0]["content"]


@pytest.mark.parametrize("refused_call", ["design", "draft"])
def test_t145_rn10_ca88_a_refusal_ends_the_generation_with_its_cause_and_no_card(fake, refused_call):
    """RN-10 / CA-88: a refusal ends the generation with the content_refused cause; no card is saved and
    the idea is never sent again rewritten."""
    from cards.models import Card

    refusal = ContentRefused("The provider refused the content.", usage=DRAFT_USAGE)
    if refused_call == "draft":
        fake.add_response(DESIGN, DESIGN_USAGE)
    fake.add_error(refusal)
    fake.add_response(DESIGN, DESIGN_USAGE)

    with pytest.raises(ContentRefused) as raised:
        _run({**REQUEST, "idea": CHARACTER_IDEA})

    assert raised.value.code == "content_refused"
    assert Card.objects.count() == 0
    assert len(fake.calls) == (1 if refused_call == "design" else 2)
