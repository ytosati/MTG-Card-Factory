"""Owner of saved data (task T188, spec RN-26, RN-63, RN-65, CA-105; plan sections 5, 7 and 16.2).

Names assumed (plan section 16.2):

    core.owners.ensure_local_user() -> User
        Creates the single local user when missing and returns it; idempotent. The upgrade
        service calls it, so a database that went through `upgrade_database()` holds exactly one.
    core.owners.local_user() -> User
        The single local user (every request acts as it). Raises when none exists yet.
    Card.owner, CardVersion.owner, UsageRecord.owner
        Required foreign keys to `settings.AUTH_USER_MODEL`.
    cards.services.create_card(owner, *, idea, ..., usage=())
    cards.services.record_usage(owner, *, provider, model, ..., card=None, direct=False)
    cards.selectors.get_card(owner, card_id), card_detail(owner, card_id), usage_for(owner, card)
        Owner first. An owner other than the row's gets None / an empty result, like a missing row.

Cards, accounts and providers are fictional.
"""

import sqlite3
import uuid

import pytest
from django.contrib.auth import get_user_model
from django.db import connections

from tests.cards_helpers import REQUEST, version_fields
from tests.config_files import full_text_settings
from tests.configured_api import assert_error_envelope, configured_api  # noqa: F401 (fixture)
from tests.generation_api_helpers import (
    GENERATIONS_URL,
    GREEN_WHITE_REQUEST,
    MODEL,
    PROVIDER,
    card_path,
    job_path,
    result_card_id,
    script_approved,
    seed_catalog,
)
from tests.job_helpers import inline_runner
from tests.setup_api_helpers import mark_ready
from tests.test_upgrade import _migrate_quietly, _query, upgrade_home  # noqa: F401 (fixture and helpers)

USAGE = {"provider": PROVIDER, "model": MODEL, "input_tokens": 100, "output_tokens": 20, "outcome": "ok"}
# The last cards migration before the owner: its data has no owner.
PRE_OWNER_CARDS_MIGRATION = "0003_usage_seconds"


@pytest.fixture
def local(db):
    from core.owners import ensure_local_user

    return ensure_local_user()


@pytest.fixture
def stranger(db):
    return get_user_model().objects.create_user(username="stranger-of-the-nine-lanterns", password=uuid.uuid4().hex)


def _create_card(owner, **usage):
    from cards import services

    return services.create_card(owner, **REQUEST, usage=[{**USAGE, **usage}], **version_fields())


# --- Local user (RN-63, CA-105) ----------------------------------------------


def test_t188_rn63_local_user_is_created_once_and_returned(db):
    """RN-63: local mode has exactly one user; creating it twice does not add a second."""
    from core.owners import ensure_local_user, local_user

    first = ensure_local_user()
    second = ensure_local_user()

    assert first.pk == second.pk == local_user().pk
    assert get_user_model().objects.count() == 1


# --- Services and selectors under an owner (RN-26) ---------------------------


def test_t188_rn26_card_version_and_usage_are_saved_under_the_owner(local):
    """RN-26: a created card, its version and its usage records belong to the owner given."""
    card = _create_card(local)

    assert card.owner == local
    assert card.versions.get().owner == local
    assert card.usage.get().owner == local


def test_t188_rn26_usage_without_a_card_is_saved_under_the_owner(local):
    """RN-09 / RN-26: a record with no card (the connection test) still has an owner."""
    from cards import services
    from cards.models import UsageRecord

    services.record_usage(local, direct=True, **USAGE)

    assert UsageRecord.objects.get().owner == local


def test_t188_rn65_a_usage_record_of_a_card_never_gets_another_owner(local, stranger):
    """RN-65 / plan 16.2: recording usage of a card for another owner is refused, so no record crosses accounts."""
    from cards import services
    from cards.models import UsageRecord

    card = _create_card(local)

    with pytest.raises(ValueError):
        services.record_usage(stranger, direct=True, card=card, **USAGE)

    assert UsageRecord.objects.filter(owner=stranger).count() == 0


def test_t188_rn63_the_local_user_can_never_sign_in(local):
    """RN-63 / plan 16.2: the single local user has an unusable password."""
    assert not local.has_usable_password()


def test_t188_rn26_selectors_list_the_owners_card_and_usage(local):
    """RN-26: the card, its current version and its usage are read back under the owner."""
    from cards import selectors

    card = _create_card(local)

    assert selectors.get_card(local, card.pk).pk == card.pk
    detail = selectors.card_detail(local, card.pk)
    assert detail["current_version"].name == version_fields()["name"]
    assert len(list(detail["usage"]["text"])) == 1
    assert len(list(selectors.usage_for(local, card))) == 1


def test_t188_rn65_selectors_return_nothing_for_another_owner(local, stranger):
    """RN-65: another owner's card is read as a missing one, with no usage either."""
    from cards import selectors

    card = _create_card(local)

    assert selectors.get_card(stranger, card.pk) is None
    assert selectors.card_detail(stranger, card.pk) is None
    assert list(selectors.usage_for(stranger, card)) == []


# --- Requests act as the local user (RN-63, RN-65) ---------------------------


@pytest.fixture
def api(configured_api, local):
    configured_api.configure(full_text_settings(provider=PROVIDER, model=MODEL))
    mark_ready()
    with inline_runner():
        yield configured_api


def test_t188_rn63_generation_saves_card_versions_and_usage_under_the_local_user(api, local, fake_text_adapter):
    """RN-63, CA-105: a generation through the API saves everything under the local user."""
    from cards.models import Card, CardVersion, UsageRecord

    script_approved(fake_text_adapter, seed_catalog())

    response = api.request("POST", GENERATIONS_URL, data=GREEN_WHITE_REQUEST)
    assert response.status_code == 202, response.content[:500]
    job = api.get(job_path(response.json()["id"])).json()
    assert job["status"] == "done", job

    card = Card.objects.get(pk=result_card_id(job["result"]))
    assert card.owner == local
    assert card.versions.count() >= 1
    assert CardVersion.objects.exclude(owner=local).count() == 0
    assert UsageRecord.objects.count() >= 1
    assert UsageRecord.objects.exclude(owner=local).count() == 0
    assert api.get(card_path(card.pk)).status_code == 200


def test_t188_rn65_another_owners_card_answers_the_same_404_as_a_missing_one(api, stranger):
    """RN-65: GET /api/cards/{id} of a card owned by someone else is `not_found`, like a missing id."""
    foreign = _create_card(stranger)

    other = assert_error_envelope(api.get(card_path(foreign.pk)), 404, "not_found")
    missing = assert_error_envelope(api.get(card_path(uuid.uuid4())), 404, "not_found")

    assert other == missing


# Every route that takes a card id, with one call each; a new route must be added here (plan 16.2).
FOREIGN_CARD_CALLS = {
    "card": [("GET", "/api/cards/{id}", None), ("PATCH", "/api/cards/{id}", {"favorite": True}),
             ("PATCH", "/api/cards/{id}", {"name": "Taken Name", "based_on": 1}), ("DELETE", "/api/cards/{id}", None)],
    "card-versions": [("GET", "/api/cards/{id}/versions", None)],
    "card-adjustments": [("POST", "/api/cards/{id}/adjustments", {"kind": "cheaper", "based_on": 1})],
    "card-version-restore": [("POST", "/api/cards/{id}/versions/1/restore", {"based_on": 1})],
}


def test_t188_rn65_every_route_with_a_card_id_is_in_the_sweep():
    """Plan 16.2: the sweep below covers every API route that takes a card id."""
    from api import urls

    routes = {pattern.name for pattern in urls.urlpatterns if "card_id" in str(pattern.pattern)}
    assert routes == set(FOREIGN_CARD_CALLS)


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [call for calls in FOREIGN_CARD_CALLS.values() for call in calls] + [("GET", "/api/usage?card={id}", None)],
)
def test_t188_rn65_another_owners_card_is_not_found_and_unchanged_on_every_route(api, stranger, method, path, body):
    """RN-65 / plan 16.2: each route answers 404 for another owner's card, as for a missing one, and changes nothing;
    an owner id in the query or a header is never trusted."""
    from cards.models import Card

    foreign = _create_card(stranger)
    before = (foreign.favorite, foreign.versions.count(), foreign.current_version.name)
    url = path.format(id=foreign.pk)
    url += ("&" if "?" in url else "?") + f"owner={stranger.pk}"

    response = api.request(method, url, data=body, HTTP_X_OWNER=str(stranger.pk))

    assert_error_envelope(response, 404, "not_found")
    foreign = Card.objects.get(pk=foreign.pk)
    assert (foreign.favorite, foreign.versions.count(), foreign.current_version.name) == before


# --- Upgrade of a data folder from before the owner (RN-42, CA-105) ----------


def _build_pre_owner_database(paths):
    """Every migration applied, then the cards app rolled back to before the owner, with earlier data."""
    from django.db.migrations.executor import MigrationExecutor

    _migrate_quietly()
    _migrate_quietly("cards", PRE_OWNER_CARDS_MIGRATION)
    state = MigrationExecutor(connections["default"]).loader.project_state(("cards", PRE_OWNER_CARDS_MIGRATION))
    old = state.apps
    for index in range(2):
        card = old.get_model("cards", "Card").objects.create(**REQUEST)
        fields = version_fields(name=f"Fictional Scout {index}")
        version = old.get_model("cards", "CardVersion").objects.create(card=card, number=1, **fields)
        old.get_model("cards", "Card").objects.filter(pk=card.pk).update(current_version=version)
        old.get_model("cards", "UsageRecord").objects.create(
            card=card, kind="text", provider=PROVIDER, model=MODEL, input_tokens=5, output_tokens=6, outcome="ok"
        )
    connections.close_all()
    columns = [row[1] for row in _query(paths.database, "PRAGMA table_info(cards_card)")]
    assert "owner_id" not in columns


def _owner_ids(paths, table):
    return [row[0] for row in _query(paths.database, f"SELECT owner_id FROM {table}")]


def test_t188_ca105_upgrade_gives_earlier_cards_versions_and_usage_to_the_local_user(upgrade_home):
    """CA-105 / RN-42: an upgraded data folder keeps its cards, now owned by the single local user."""
    from core.startup import upgrade_database

    _build_pre_owner_database(upgrade_home)

    upgrade_database()

    connections.close_all()
    users = _query(upgrade_home.database, "SELECT id FROM auth_user")
    assert len(users) == 1
    local_id = users[0][0]
    for table in ("cards_card", "cards_cardversion", "cards_usagerecord"):
        assert _owner_ids(upgrade_home, table) == [local_id] * 2, table


def test_t188_rn63_the_local_user_made_by_the_upgrade_can_never_sign_in(upgrade_home):
    """RN-63: the local user created while upgrading an earlier data folder has an unusable password."""
    from core.startup import upgrade_database

    _build_pre_owner_database(upgrade_home)

    upgrade_database()

    connections.close_all()
    [(password,)] = _query(upgrade_home.database, "SELECT password FROM auth_user")
    assert password.startswith("!")


def test_t55_rn42_upgraded_versions_keep_the_date_of_their_card(upgrade_home):
    """RN-42: versions saved before the version date existed take their card's creation time, not the upgrade's."""
    from core.startup import upgrade_database

    _build_pre_owner_database(upgrade_home)
    with sqlite3.connect(upgrade_home.database) as connection:
        connection.execute("UPDATE cards_card SET created_at = '2026-01-02 03:04:05'")
    connection.close()

    upgrade_database()

    connections.close_all()
    dates = _query(upgrade_home.database, "SELECT created_at FROM cards_cardversion")
    assert [row[0] for row in dates] == ["2026-01-02 03:04:05"] * 2


def test_t188_rn63_upgrading_twice_creates_no_second_user(upgrade_home):
    """RN-63: the local user is created once, however many times the upgrade runs."""
    from core.startup import upgrade_database

    _build_pre_owner_database(upgrade_home)

    upgrade_database()
    upgrade_database()

    connections.close_all()
    assert len(_query(upgrade_home.database, "SELECT id FROM auth_user")) == 1


def test_t188_rn63_upgrade_of_a_new_data_folder_creates_the_local_user(upgrade_home):
    """RN-63: with no database, the upgrade creates the schema and the single local user."""
    from core.startup import upgrade_database

    upgrade_database()

    connections.close_all()
    assert len(_query(upgrade_home.database, "SELECT id FROM auth_user")) == 1
