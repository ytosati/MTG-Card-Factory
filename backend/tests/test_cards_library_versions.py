"""Library, edit, versions and restore of a card (tasks T54, T55, T56; spec RN-23, RN-25, RN-26,
CA-12, CA-13, CA-31, CA-55).

Details: specs/plan.md, section 6.

Assumed contract:

    GET    /api/cards?favorite=true|false   {"cards": [{id, name, mana_cost, type_line, rarity, status,
                                             favorite, power_level, version, created_at, updated_at}]}
    PATCH  /api/cards/{id}  {"favorite": bool}                 no new version
    PATCH  /api/cards/{id}  {"based_on": n, <editable fields>} 200 card; one new version, revalidated
    DELETE /api/cards/{id}                                      204; the versions go with the card
    GET    /api/cards/{id}/versions                             {"versions": [...]}, newest first
    POST   /api/cards/{id}/versions/{n}/restore {"based_on": m} 201 card; one new version

An edit or a restore of a version that is no longer current answers 409 `card_changed`, saving nothing.
Every card and cost is fictional.
"""

import uuid

import pytest

from tests.cards_helpers import REQUEST, REJECTED_VALIDATION, version_fields
from tests.config_files import full_text_settings
from tests.configured_api import assert_error_envelope, configured_api  # noqa: F401 (fixture)
from tests.job_helpers import inline_runner
from tests.setup_api_helpers import mark_ready

pytestmark = pytest.mark.django_db

CARDS_URL = "/api/cards"
MALFORMED_COST = "{1}{G"


@pytest.fixture
def local(db):
    from core.owners import ensure_local_user

    return ensure_local_user()


@pytest.fixture
def api(configured_api, local, fake_text_adapter):
    configured_api.configure(full_text_settings())
    mark_ready()
    configured_api.adapter = fake_text_adapter
    with inline_runner():
        yield configured_api


def _card(owner, **overrides):
    from cards import services

    return services.create_card(owner, **REQUEST, **version_fields(**overrides))


def _url(card, suffix=""):
    return f"{CARDS_URL}/{card.pk}{suffix}"


def _patch(api, card, body):
    return api.request("PATCH", _url(card), data=body)


def _version_count(card):
    return card.versions.count()


# --- Library (T54, CA-31, RN-26) ----------------------------------------------


def test_t54_ca31_saved_card_is_listed_in_a_new_session_with_its_row_fields(api, local):
    """CA-31: a saved card is listed by a client that never saw it, with the fields a library row needs."""
    from rest_framework.test import APIClient

    card = _card(local)

    response = APIClient().get(CARDS_URL)

    assert response.status_code == 200, response.content[:500]
    (row,) = response.json()["cards"]
    assert row["id"] == str(card.pk)
    assert row["name"] == "Thornveil Courier"
    assert row["mana_cost"] == "{1}{G}{G/U}"
    assert row["type_line"] == "Creature — Elf Scout"
    assert (row["rarity"], row["status"], row["favorite"]) == ("uncommon", "approved", False)
    assert (row["power_level"], row["version"]) == ("medium", 1)
    assert {"created_at", "updated_at"} <= set(row)


def test_t54_ca31_favorite_lists_the_card_among_favorites_with_no_new_version(api, local):
    """CA-31 / RN-25: favoriting is not a change; the favorites filter lists it and the others do not."""
    favorite, other = _card(local), _card(local, name="Hollow Lantern")

    response = _patch(api, favorite, {"favorite": True})

    assert response.status_code == 200 and response.json()["favorite"] is True
    assert _version_count(favorite) == 1
    listed = api.get(f"{CARDS_URL}?favorite=true").json()["cards"]
    assert [row["id"] for row in listed] == [str(favorite.pk)]
    unlisted = api.get(f"{CARDS_URL}?favorite=false").json()["cards"]
    assert [row["id"] for row in unlisted] == [str(other.pk)]
    assert len(api.get(CARDS_URL).json()["cards"]) == 2


def test_t54_ca31_deleted_card_is_gone_with_its_versions(api, local):
    """CA-31 / RN-26: after deletion the card is not listed and its versions are removed."""
    from cards.models import CardVersion

    kept, gone = _card(local), _card(local, name="Hollow Lantern")

    response = api.request("DELETE", _url(gone))

    assert response.status_code == 204 and response.content == b""
    assert [row["id"] for row in api.get(CARDS_URL).json()["cards"]] == [str(kept.pk)]
    assert_error_envelope(api.get(_url(gone)), 404, "not_found")
    assert CardVersion.objects.filter(card_id=gone.pk).count() == 0
    assert CardVersion.objects.filter(card_id=kept.pk).count() == 1


def test_t54_the_favorite_filter_refuses_a_value_that_is_not_a_boolean(api, local):
    """A malformed filter is a validation error, not an empty list."""
    error = assert_error_envelope(api.get(f"{CARDS_URL}?favorite=maybe"), 400, "validation")
    assert "favorite" in error["fields"]


# --- Edit (T55, CA-12, CA-55, RN-23) ------------------------------------------


def test_t55_ca12_a_malformed_cost_is_saved_rejected_without_a_provider_call(api, local):
    """CA-12: the edit is saved as a rejected version with its causes, with no provider call."""
    card = _card(local)

    response = _patch(api, card, {"based_on": 1, "mana_cost": MALFORMED_COST})

    assert response.status_code == 200, response.content[:500]
    version = response.json()["current_version"]
    assert (version["number"], version["status"], version["origin"]) == (2, "rejected", "edited")
    assert version["validation"]["status"] == "rejected" and version["validation"]["causes"]
    assert version["mana_cost"] == MALFORMED_COST
    assert _version_count(card) == 2
    assert api.adapter.calls == []


def test_t55_ca12_a_valid_cost_edit_recomputes_the_mana_value_and_makes_one_version(api, local):
    """CA-12 / RN-17: a valid cost recomputes the mana value; one version is created and it is approved."""
    card = _card(local, status="rejected", validation=REJECTED_VALIDATION)

    response = _patch(api, card, {"based_on": 1, "mana_cost": "{2}{G}{G/U}{U}"})

    version = response.json()["current_version"]
    assert response.status_code == 200 and version["number"] == 2
    assert (version["mana_value"], version["status"]) == (5, "approved")
    assert _version_count(card) == 2


def test_t55_ca55_an_edit_keeps_the_power_indicator_and_notes_marked_outdated(api, local):
    """CA-55 / RN-23: the indicator, its justification and the design notes stay, marked as possibly outdated."""
    card = _card(local, design_notes="Meant to anchor a top-of-library deck.")

    version = _patch(api, card, {"based_on": 1, "name": "Thornveil Scout"}).json()["current_version"]

    assert version["name"] == "Thornveil Scout"
    assert version["power_indicator"] == "in_range"
    assert version["power_justification"] == version_fields()["power_justification"]
    assert version["power_outdated"] is True
    assert version["design_notes"] == "Meant to anchor a top-of-library deck."
    assert version["design_notes_outdated"] is True
    assert api.adapter.calls == []


def test_t55_rn23_every_editable_field_including_the_starting_loyalty_is_saved(api, local):
    """RN-23: name, cost, type line, rules text, power, toughness and starting loyalty are editable."""
    card = _card(local)
    body = {
        "based_on": 1,
        "name": "Lantern Warden",
        "mana_cost": "{2}{G}",
        "type_line": "Creature — Elf Warrior",
        "rules_text": "Vigilance",
        "power": "3",
        "toughness": "4",
        "starting_loyalty": 4,
    }

    version = _patch(api, card, body).json()["current_version"]

    for name, value in body.items():
        if name != "based_on":
            assert version[name] == value, name


@pytest.mark.parametrize(
    "body", [{"rarity": "rare"}, {"mana_value": 9}, {"status": "approved"}, {"power_indicator": "too_weak"}]
)
def test_t55_a_field_that_is_not_editable_is_refused_and_nothing_is_saved(api, local, body):
    """RN-23: only the text fields are editable; any other field is a validation error."""
    card = _card(local)

    error = assert_error_envelope(_patch(api, card, {"based_on": 1, "name": "Other", **body}), 400, "validation")

    assert set(error["fields"]) == set(body)
    assert _version_count(card) == 1


def test_t55_an_edit_without_the_version_it_starts_from_is_refused(api, local):
    """RN-25: `based_on` is required for an edit."""
    card = _card(local)

    error = assert_error_envelope(_patch(api, card, {"name": "Other"}), 400, "validation")

    assert "based_on" in error["fields"]
    assert _version_count(card) == 1


def test_t55_rn25_an_edit_of_an_outdated_version_is_refused_and_saves_nothing(api, local):
    """RN-25: an edit started from a version that is no longer current answers `card_changed`."""
    card = _card(local)
    assert _patch(api, card, {"based_on": 1, "name": "First edit"}).status_code == 200

    error = assert_error_envelope(_patch(api, card, {"based_on": 1, "name": "Late edit"}), 409, "card_changed")

    assert error["message"] == "The card changed since you opened it. Its current version is shown again."
    assert _version_count(card) == 2
    assert api.get(_url(card)).json()["current_version"]["name"] == "First edit"


# --- Versions and restore (T56, CA-13, RN-25) ---------------------------------


def test_t56_versions_are_listed_newest_first(api, local):
    """RN-25: every version is listed with its number, newest first."""
    card = _card(local)
    _patch(api, card, {"based_on": 1, "name": "First edit"})

    versions = api.get(_url(card, "/versions")).json()["versions"]

    assert [(v["number"], v["origin"], v["name"]) for v in versions] == [
        (2, "edited", "First edit"),
        (1, "generated", "Thornveil Courier"),
    ]


def test_t56_ca13_a_restore_brings_back_fields_indicator_and_marks_as_a_new_version(api, local):
    """CA-13: the fields, the power indicator with its justification and its mark come back, revalidated."""
    card = _card(local, design_notes="Notes of the first version.")
    _patch(api, card, {"based_on": 1, "mana_cost": MALFORMED_COST, "name": "Broken Courier"})
    _patch(api, card, {"based_on": 2, "mana_cost": "{1}{G}"})
    from_edit = api.request("POST", _url(card, "/versions/3/restore"), data={"based_on": 3})
    assert from_edit.status_code == 201
    assert from_edit.json()["current_version"]["power_outdated"] is True

    response = api.request("POST", _url(card, "/versions/1/restore"), data={"based_on": 4})

    assert response.status_code == 201, response.content[:500]
    version = response.json()["current_version"]
    original = version_fields()
    assert (version["number"], version["origin"]) == (5, "restored")
    assert version["name"] == original["name"] and version["mana_cost"] == original["mana_cost"]
    assert version["power_indicator"] == original["power_indicator"]
    assert version["power_justification"] == original["power_justification"]
    assert (version["power_outdated"], version["design_notes_outdated"]) == (False, False)
    assert version["design_notes"] == "Notes of the first version."
    assert (version["status"], version["validation"]["causes"]) == ("approved", [])
    assert _version_count(card) == 5
    assert api.adapter.calls == []


def test_t56_ca13_a_restore_is_revalidated_and_brings_back_the_revision_failure(api, local):
    """CA-13 / RN-15: a restored rejected version is revalidated, and its revision failure comes back."""
    failure = {"code": "provider_unavailable", "message": "The provider is unavailable."}
    card = _card(
        local, mana_cost=MALFORMED_COST, status="rejected", validation=REJECTED_VALIDATION, revision_failure=failure
    )
    _patch(api, card, {"based_on": 1, "mana_cost": "{1}{G}"})
    assert api.get(_url(card)).json()["current_version"]["revision_failure"] is None

    response = api.request("POST", _url(card, "/versions/1/restore"), data={"based_on": 2})

    version = response.json()["current_version"]
    assert version["revision_failure"] == failure
    assert version["status"] == "rejected" and version["validation"]["causes"]
    assert version["validation"] != REJECTED_VALIDATION


def test_t56_rn25_a_restore_of_an_outdated_version_is_refused_and_saves_nothing(api, local):
    """RN-25: a restore started from a version that is no longer current answers `card_changed`."""
    card = _card(local)
    _patch(api, card, {"based_on": 1, "name": "First edit"})

    response = api.request("POST", _url(card, "/versions/1/restore"), data={"based_on": 1})

    assert_error_envelope(response, 409, "card_changed")
    assert _version_count(card) == 2


def test_t56_a_restore_names_the_version_it_starts_from_and_an_unknown_version_is_not_found(api, local):
    """RN-25: `based_on` is required; a version that does not exist is `not_found`."""
    card = _card(local)

    error = assert_error_envelope(api.request("POST", _url(card, "/versions/1/restore"), data={}), 400, "validation")
    assert "based_on" in error["fields"]
    missing = api.request("POST", _url(card, "/versions/9/restore"), data={"based_on": 1})
    assert_error_envelope(missing, 404, "not_found")
    assert _version_count(card) == 1


# --- Another owner's card (RN-65) ---------------------------------------------


def test_t54_rn65_another_owners_card_is_not_found_for_every_new_endpoint(api, local):
    """RN-65: list, favorite, edit, delete, versions and restore treat another owner's card as a missing one."""
    from django.contrib.auth import get_user_model

    from cards.models import Card

    stranger = get_user_model().objects.create_user(
        username="stranger-of-the-nine-lanterns", password=uuid.uuid4().hex
    )
    foreign, missing = _card(stranger), uuid.uuid4()

    assert api.get(CARDS_URL).json()["cards"] == []
    calls = [
        ("PATCH", "", {"favorite": True}),
        ("PATCH", "", {"based_on": 1, "name": "Taken"}),
        ("DELETE", "", None),
        ("GET", "/versions", None),
        ("POST", "/versions/1/restore", {"based_on": 1}),
    ]
    for method, suffix, body in calls:
        other = assert_error_envelope(api.request(method, _url(foreign, suffix), data=body), 404, "not_found")
        absent = assert_error_envelope(
            api.request(method, f"{CARDS_URL}/{missing}{suffix}", data=body), 404, "not_found"
        )
        assert other == absent, (method, suffix)

    assert _version_count(foreign) == 1
    assert Card.objects.filter(pk=foreign.pk, favorite=False).exists()
