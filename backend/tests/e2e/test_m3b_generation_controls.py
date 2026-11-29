"""Milestone 3b end-to-end flow: generation controls through the API (task T147).

Spec: RN-51, RN-53, RN-55, RN-57, CA-83, CA-87, CA-91, CA-94. Same setting as the Milestone 3 flow
(`tests/e2e/test_m3_first_card.py`): the built reference database, fictional comparables, the fake
text adapter and the real job thread pool. Every flow sends `POST /api/generations`, follows the job
and reads the card with `GET /api/cards/{id}`.
"""

import pytest

from tests.config_files import full_text_settings
from tests.generation_api_helpers import (
    CARD_VERSION_KEY,
    DESIGN_USAGE,
    DRAFT_USAGE,
    GENERATIONS_URL,
    GREEN_WHITE_REQUEST,
    MODEL,
    PROVIDER,
    card_answer,
    card_path,
    cite,
    design_answer,
    result_card_id,
    seed_catalog,
)

pytestmark = pytest.mark.django_db(transaction=True)

STEPS = {"design", "search", "draft", "validation", "revision"}


@pytest.fixture
def rows(app):
    job = app.start_build()
    ended, _ = app.follow_job(job["id"])
    assert ended["status"] == "done", ended
    app.api.configure(full_text_settings(provider=PROVIDER, model=MODEL))
    return seed_catalog()


@pytest.fixture
def fake(fake_text_adapter, rows):
    return fake_text_adapter


def _generate(app, fake, request, draft):
    """Script the design and draft answers, run the request; returns (card, version, bodies seen)."""
    fake.add_response(design_answer(), DESIGN_USAGE)
    fake.add_response(draft, DRAFT_USAGE)
    response = app.api.request("POST", GENERATIONS_URL, data=request, **app.origin)
    assert response.status_code == 202, response.content[:500]
    ended, seen = app.follow_job(response.json()["id"])
    assert (ended["status"], ended["error"]) == ("done", None), ended
    assert ended["step"] is None, "The step is cleared when the job ends (RN-55)."
    assert {body["step"] for body in seen} - {None} <= STEPS
    card = app.json(card_path(result_card_id(ended["result"])))
    return card, card[CARD_VERSION_KEY], seen


def _assert_request_kept(card, request):
    assert card["idea"] == request["idea"]
    assert card["color_identity"] == request["color_identity"]
    assert card["power_level"] == request["power_level"]
    assert card["generation_effort"] == request["generation_effort"]


@pytest.mark.parametrize("effort", ["low", "medium", "high"])
def test_m3b_rn53_ca83_a_generation_at_each_effort_is_saved_with_its_effort(app, fake, rows, effort):
    """RN-53, CA-83, RN-55: each effort ends in an approved card that records the effort; only high
    effort returns design notes."""
    request = {**GREEN_WHITE_REQUEST, "generation_effort": effort}
    draft = card_answer(rows, comparables=[cite(rows["lanternroot"], request=request)])
    if effort == "high":
        draft["design_notes"] = "The lanterns are the elves' signal; each new elf lights one more."

    card, version, _ = _generate(app, fake, request, draft)

    _assert_request_kept(card, request)
    assert version["status"] == "approved"
    assert version["starting_loyalty"] is None
    assert bool(version["design_notes"]) == (effort == "high")


def test_m3b_rn53_ca83_a_high_effort_card_shows_its_design_notes(app, fake, rows):
    """RN-53, CA-83: the design notes of a high-effort card are read back with the card."""
    request = {**GREEN_WHITE_REQUEST, "generation_effort": "high"}
    notes = "Lanterns mark the elves' rally; the trigger costs one more than Lanternroot Shaman."
    draft = card_answer(rows, comparables=[cite(rows["lanternroot"], request=request)], design_notes=notes)

    card, version, _ = _generate(app, fake, request, draft)

    assert version["design_notes"] == notes
    assert version["design_notes_outdated"] is False
    assert any(call.schema.get("properties", {}).get("design_notes") for call in fake.calls[1:])


def test_m3b_rn51_ca91_a_card_named_after_an_existing_card_is_not_rejected(app, fake, rows):
    """RN-51, CA-91: a generated card named exactly like a card of the database is approved."""
    draft = card_answer(rows, name="Glowmoss Herder")

    card, version, _ = _generate(app, fake, GREEN_WHITE_REQUEST, draft)

    assert version["name"] == "Glowmoss Herder"
    assert (version["status"], version["validation"]["causes"]) == ("approved", [])


@pytest.mark.parametrize("level, rarity", [("casual", "common"), ("medium", "rare"), ("strong", "mythic")])
def test_m3b_ca94_each_power_level_gives_its_rarity(app, fake, rows, level, rarity):
    """CA-94: casual, medium and strong requests give common, rare and mythic cards."""
    request = {**GREEN_WHITE_REQUEST, "power_level": level}
    draft = card_answer(rows, comparables=[cite(rows["lanternroot"], request=request)])

    card, version, _ = _generate(app, fake, request, draft)

    _assert_request_kept(card, request)
    assert version["rarity"] == rarity


def test_m3b_rn57_a_planeswalker_is_saved_with_its_starting_loyalty(app, fake, rows):
    """RN-57: a legendary planeswalker is approved and shows its starting loyalty."""
    draft = card_answer(
        rows,
        name="Vell, Lantern Warden",
        type_line="Legendary Planeswalker — Vell",
        rules_text="+1: Create a 1/1 green Elf creature token.\n−3: Creatures you control get +2/+2 until end of turn.",
        power="",
        toughness="",
        starting_loyalty=4,
    )

    card, version, _ = _generate(app, fake, GREEN_WHITE_REQUEST, draft)

    assert (version["status"], version["starting_loyalty"]) == ("approved", 4)


def test_m3b_ca87_a_planeswalker_without_loyalty_is_rejected_with_a_cause(app, fake, rows):
    """CA-87, RN-57: a planeswalker that answers no loyalty is rejected, with a cause, through the API."""
    bad = card_answer(
        rows,
        name="Vell, Lantern Warden",
        type_line="Legendary Planeswalker — Vell",
        rules_text="+1: Create a 1/1 green Elf creature token.",
        power="",
        toughness="",
        starting_loyalty=0,
    )
    fake.add_response(design_answer(), DESIGN_USAGE)
    fake.add_response(bad, DRAFT_USAGE)
    fake.add_response(bad, DRAFT_USAGE)
    response = app.api.request("POST", GENERATIONS_URL, data=GREEN_WHITE_REQUEST, **app.origin)
    ended, _ = app.follow_job(response.json()["id"])

    assert ended["status"] == "done", ended
    version = app.json(card_path(result_card_id(ended["result"])))[CARD_VERSION_KEY]
    assert version["status"] == "rejected"
    assert version["validation"]["causes"]
