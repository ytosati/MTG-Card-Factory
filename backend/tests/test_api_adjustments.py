"""POST /api/cards/{id}/adjustments (task T57, spec RN-08, RN-24, RN-25, RN-50, CA-30, CA-70).

Body `{kind, based_on}`; the adjustment runs as an `adjust` job through `core.jobs.submit` and answers
202 with the job. The done job's result is `{"card": id}`; a failed one carries the cause in its error
envelope and leaves the current version unchanged.
"""

import json

import pytest

from generation.prompts import ADJUSTMENT_KINDS
from providers.errors import ModelNotFound, ProviderUnavailable
from tests.cards_helpers import local_owner, version_fields
from tests.config_files import full_text_settings
from tests.configured_api import assert_error_envelope, configured_api  # noqa: F401 (fixture)
from tests.generation_api_helpers import HeldExecutor, job_path
from tests.job_helpers import JOB_FIELDS, envelope_error, inline_runner, runner_installed, watchdog_calls_counted
from tests.setup_api_helpers import mark_ready
from tests.test_generation_adjust import ADJUST_USAGE, _answer
from tests.test_provider_openai_text import UNKNOWN_MODEL, FakeSend, _http

pytestmark = pytest.mark.django_db

FAST_MODEL = "fake-text-model-1-quick"


@pytest.fixture
def api(configured_api):  # noqa: F811
    configured_api.configure(full_text_settings())
    mark_ready()
    with inline_runner():
        yield configured_api


@pytest.fixture
def fake(fake_text_adapter):
    return fake_text_adapter


def _card(owner=None):
    from cards import services
    from tests.cards_helpers import REQUEST

    return services.create_card(owner or local_owner(), **REQUEST, **version_fields())


def _post(api, card, body=None):
    body = {"kind": "cheaper", "based_on": 1} if body is None else body
    return api.request("POST", f"/api/cards/{card.pk}/adjustments", data=body)


def _job(api, response):
    assert response.status_code == 202, response.content[:500]
    body = response.json()
    assert set(body) == JOB_FIELDS and body["kind"] == "adjust", body
    ended = api.get(job_path(body["id"]))
    assert ended.status_code == 200
    return ended.json()


def _names(card):
    return [version.name for version in card.versions.order_by("number")]


def test_t57_ca30_an_adjustment_starts_a_job_that_saves_a_version_and_names_the_card(api, fake):
    """RN-24 / CA-70: 202 with an `adjust` job that holds the watchdog; its result carries the card id."""
    card = _card()
    fake.add_response(_answer(), ADJUST_USAGE)
    executor = HeldExecutor()

    with runner_installed(executor), watchdog_calls_counted() as counts:
        response = _post(api, card)
        assert response.status_code == 202 and fake.calls == [] and counts == {"hold": 1, "release": 0}
        executor.run_all()
        assert counts == {"hold": 1, "release": 1}
        job = api.get(job_path(response.json()["id"])).json()

    assert job["status"] == "done" and job["result"] == {"card": str(card.pk)}, job
    assert _names(card)[-1] == "Thornveil Courier" and card.versions.count() == 2


@pytest.mark.parametrize(
    "body",
    [{"kind": "cheaper"}, {"based_on": 1}, {"kind": "bigger", "based_on": 1}, {"kind": "cheaper", "based_on": 0}],
    ids=["no-based-on", "no-kind", "unknown-kind", "based-on-zero"],
)
def test_t57_a_bad_body_names_the_field_and_starts_nothing(api, fake, body):
    from core.models import Job

    card = _card()
    error = assert_error_envelope(_post(api, card, body), 400, "validation")
    assert set(error["fields"]) <= {"kind", "based_on"} and error["fields"]
    assert Job.objects.count() == 0 and fake.calls == []


def test_t57_every_kind_is_accepted(api, fake):
    for kind in ADJUSTMENT_KINDS:
        card = _card()
        fake.add_response(_answer(), ADJUST_USAGE)
        assert _job(api, _post(api, card, {"kind": kind, "based_on": 1}))["status"] == "done"


def test_t57_rn08_a_text_setting_to_fix_starts_no_job_and_no_call(api):
    from core.models import Job

    card = _card()
    api.configure(full_text_settings(key=""))
    error = assert_error_envelope(_post(api, card), 400, "config_invalid")
    assert error["setting"] == "LLM_API_KEY"
    assert Job.objects.count() == 0


def test_t57_rn50_an_adjustment_is_refused_while_a_generation_job_runs(api, fake):
    card = _card()
    executor = HeldExecutor()
    with runner_installed(executor):
        assert _post(api, card).status_code == 202
        assert_error_envelope(_post(api, card), 409, "generation_running")
        assert len(executor.pending) == 1
    assert fake.calls == []


def test_t57_ca30_a_provider_failure_names_the_cause_and_leaves_the_version(api, fake):
    card = _card()
    fake.add_error(ProviderUnavailable("The provider could not be reached."))
    job = _job(api, _post(api, card))
    assert job["status"] == "failed" and job["result"] is None
    assert envelope_error(job["error"])["code"] == "provider_unavailable"
    assert card.versions.count() == 1


def test_t57_rn25_a_changed_card_fails_the_job_with_card_changed(api, fake):
    card = _card()
    job = _job(api, _post(api, card, {"kind": "cheaper", "based_on": 2}))
    assert envelope_error(job["error"])["code"] == "card_changed"
    assert fake.calls == [] and card.versions.count() == 1


def _real_openai_with_unknown_model(monkeypatch):
    from providers import factory
    from providers.openai_text import OpenAITextAdapter

    send = FakeSend(_http(404, UNKNOWN_MODEL))
    monkeypatch.setitem(
        factory._TEXT_ADAPTERS, "openai", lambda **kwargs: OpenAITextAdapter(send=send, **kwargs)
    )
    return send


def test_t57_rn08_an_unknown_fast_model_names_llm_model_fast(api, monkeypatch):
    """RN-08: the adjustment runs on the fast model, so the rejected model's setting is LLM_MODEL_FAST."""
    card = _card()
    api.configure(full_text_settings() | {"LLM_MODEL_FAST": FAST_MODEL})
    send = _real_openai_with_unknown_model(monkeypatch)

    job = _job(api, _post(api, card))

    inner = envelope_error(job["error"])
    assert (inner["code"], inner["setting"]) == ("model_not_found", "LLM_MODEL_FAST")
    assert len(send.calls) == 1 and card.versions.count() == 1
    assert "fictional" not in json.dumps(job)
