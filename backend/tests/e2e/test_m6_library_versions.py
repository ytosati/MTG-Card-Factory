"""Milestone 6 end-to-end flow: library, edit, versions, adjustments and rebuild (task T121).

Spec: RN-23, RN-24, RN-25, RN-26, RN-42, CA-12, CA-13, CA-30, CA-31, CA-81. Same setting as the
Milestone 3b flow: the built reference database, fictional comparables, the fake text adapter and the
real job thread pool. Images arrive with Milestone 7, so the rebuild check covers cards and versions.
"""

import pytest

from tests.config_files import full_text_settings
from tests.configured_api import assert_error_envelope
from tests.generation_api_helpers import (
    CARD_VERSION_KEY,
    CARDS_URL,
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
from tests.test_generation_adjust import ADJUST_USAGE

pytestmark = pytest.mark.django_db(transaction=True)

BAD_COST = "{2}{G"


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


def _generate(app, fake, rows, name):
    fake.add_response(design_answer(), DESIGN_USAGE)
    draft = card_answer(rows, comparables=[cite(rows["lanternroot"])], name=name)
    fake.add_response(draft, DRAFT_USAGE)
    response = app.api.request("POST", GENERATIONS_URL, data=GREEN_WHITE_REQUEST, **app.origin)
    assert response.status_code == 202, response.content[:500]
    ended, _ = app.follow_job(response.json()["id"])
    assert (ended["status"], ended["error"]) == ("done", None), ended
    return result_card_id(ended["result"])


def _patch(app, card_id, body):
    return app.api.request("PATCH", card_path(card_id), data=body, **app.origin)


def _library(app, query=""):
    return {row["id"]: row for row in app.json(f"{CARDS_URL}{query}")["cards"]}


def _versions(app, card_id):
    return app.json(f"{card_path(card_id)}/versions")["versions"]


def test_m6_the_library_demo_path_from_generation_to_delete(app, fake, rows):
    """RN-26, CA-31, RN-25, RN-23, CA-12, RN-24, CA-30, CA-13: list, favorite, bad edit, fix, adjust,
    restore and delete through the API."""
    keep = _generate(app, fake, rows, "Vellwood Lanternkeeper")
    other = _generate(app, fake, rows, "Hollow Lanternkeeper")

    # Listed (CA-31), then favorited with no new version (RN-25).
    library = _library(app)
    assert set(library) == {keep, other}
    assert library[keep]["name"] == "Vellwood Lanternkeeper" and library[keep]["favorite"] is False
    response = _patch(app, keep, {"favorite": True})
    assert response.status_code == 200 and response.json()["favorite"] is True
    assert list(_library(app, "?favorite=true")) == [keep]
    assert len(_versions(app, keep)) == 1

    # A malformed cost is rejected with causes and no provider call (CA-12, RN-23).
    calls_before = len(fake.calls)
    response = _patch(app, keep, {"based_on": 1, "mana_cost": BAD_COST})
    assert response.status_code == 200, response.content[:500]
    version = response.json()[CARD_VERSION_KEY]
    assert (version["number"], version["status"], version["origin"]) == (2, "rejected", "edited")
    assert version["validation"]["causes"]
    assert len(fake.calls) == calls_before, "An edit called the provider."
    assert _library(app)[keep]["status"] == "rejected"

    # Fixed: approved again as version 3.
    response = _patch(app, keep, {"based_on": 2, "mana_cost": "{2}{G}{W}"})
    version = response.json()[CARD_VERSION_KEY]
    assert (version["number"], version["status"]) == (3, "approved")

    # Outdated based_on: card_changed, nothing saved (RN-25).
    assert_error_envelope(_patch(app, keep, {"based_on": 2, "name": "Late"}), 409, "card_changed")
    assert len(_versions(app, keep)) == 3

    # Adjusted (RN-24, CA-30): one provider call, one new version.
    fake.add_response(
        {
            **{k: card_answer(rows)[k] for k in ("name", "type_line", "rules_text", "power", "toughness")},
            "mana_cost": "{1}{G}{W}",
            "starting_loyalty": 0,
            "rationale": "One mana cheaper, with the same trigger and a smaller margin.",
            "power_justification": "Close to Glowmoss Herder at a lower cost.",
            "power_indicator": "in_range",
        },
        ADJUST_USAGE,
    )
    response = app.api.request(
        "POST", f"{card_path(keep)}/adjustments", data={"kind": "cheaper", "based_on": 3}, **app.origin
    )
    assert response.status_code == 202, response.content[:500]
    ended, _ = app.follow_job(response.json()["id"])
    assert (ended["status"], ended["result"]) == ("done", {"card": keep}), ended
    current = app.json(card_path(keep))[CARD_VERSION_KEY]
    assert (current["number"], current["origin"], current["mana_cost"]) == (4, "adjusted", "{1}{G}{W}")

    # An earlier version restored as a new one (CA-13).
    calls_before = len(fake.calls)
    response = app.api.request(
        "POST", f"{card_path(keep)}/versions/1/restore", data={"based_on": 4}, **app.origin
    )
    assert response.status_code == 201, response.content[:500]
    restored = response.json()[CARD_VERSION_KEY]
    assert (restored["number"], restored["origin"], restored["mana_cost"]) == (5, "restored", "{2}{G}{W}")
    assert len(fake.calls) == calls_before
    assert [v["number"] for v in _versions(app, keep)] == [5, 4, 3, 2, 1]

    # The other card is deleted with its versions (RN-26).
    assert app.api.request("DELETE", card_path(other), **app.origin).status_code == 204
    assert list(_library(app)) == [keep]
    assert_error_envelope(app.api.get(card_path(other)), 404, "not_found")


def test_m6_rn42_ca81_a_raised_catalog_version_asks_for_the_rebuild_and_keeps_every_card(
    app, fake, rows, monkeypatch
):
    """RN-42, CA-81: a raised catalog version makes the database not ready; Setup asks for the rebuild;
    after it every saved card and version is still listed."""
    from catalog import sources

    card = _generate(app, fake, rows, "Vellwood Lanternkeeper")
    assert _patch(app, card, {"based_on": 1, "name": "Vellwood Scout"}).status_code == 200
    before = _versions(app, card)

    monkeypatch.setattr(sources, "CATALOG_VERSION", sources.CATALOG_VERSION + 1)
    assert app.status()["database_ready"] is False
    assert app.setup()["database_ready"] is False

    ended, _ = app.follow_job(app.start_build()["id"])
    assert ended["status"] == "done", ended
    assert app.status()["database_ready"] is True
    assert app.setup()["database_ready"] is True

    assert list(_library(app)) == [card]
    assert _versions(app, card) == before
