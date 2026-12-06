"""POST /api/status/connection-test for the text models (task T45, spec RN-08, RN-09, CA-25).

Values are fictional; the fake adapter stands in for the provider.
"""

import json

import pytest

from providers.base import Usage
from providers.errors import AuthError, ModelNotFound, QuotaError
from tests.config_files import FAKE_TEXT_KEY, full_text_settings
from tests.configured_api import configured_api  # noqa: F401 (fixture)
from tests.generation_api_helpers import install_fake
from tests.job_helpers import inline_runner

pytestmark = pytest.mark.django_db

URL = "/api/status/connection-test"
FAST = "fake-fast-model-1"
SELF_ECHO = "fictional provider text " + FAKE_TEXT_KEY


@pytest.fixture
def fake(monkeypatch):
    with inline_runner():
        yield install_fake(monkeypatch)


def _post(api):
    response = api.request("POST", URL)
    assert FAKE_TEXT_KEY not in response.content.decode()
    return response


def _records():
    from cards.models import UsageRecord

    return list(UsageRecord.objects.order_by("pk"))


def test_t45_rn08_working_key_reports_the_main_model_only(configured_api, fake):
    configured_api.configure(full_text_settings(), secrets=[FAKE_TEXT_KEY])
    fake.add_response({"ok": True}, Usage(9, 3, seconds=0.2))

    response = _post(configured_api)

    assert response.status_code == 200
    assert response.json() == {
        "text": [
            {
                "setting": "LLM_MODEL",
                "model": "fake-text-model-1",
                "ok": True,
                "code": None,
                "message": None,
                "setting_to_fix": None,
                "seconds": 0.2,
            }
        ]
    }
    assert len(fake.calls) == 1 and fake.calls[0].effort == "low" and fake.calls[0].max_output_tokens


def test_t45_rn05_a_different_fast_model_is_tried_too(configured_api, fake):
    configured_api.configure(full_text_settings() | {"LLM_MODEL_FAST": FAST}, secrets=[FAKE_TEXT_KEY])
    fake.add_response({"ok": True}, Usage(9, 3))
    fake.add_response({"ok": True}, Usage(8, 2))

    body = _post(configured_api).json()

    assert [(e["setting"], e["model"], e["ok"]) for e in body["text"]] == [
        ("LLM_MODEL", "fake-text-model-1", True),
        ("LLM_MODEL_FAST", FAST, True),
    ]


def test_t45_rn05_a_fast_model_equal_to_the_main_one_is_not_tried_twice(configured_api, fake):
    configured_api.configure(full_text_settings() | {"LLM_MODEL_FAST": "fake-text-model-1"}, secrets=[FAKE_TEXT_KEY])
    fake.add_response({"ok": True}, Usage(9, 3))

    assert len(_post(configured_api).json()["text"]) == 1


@pytest.mark.parametrize("error, code", [(AuthError(SELF_ECHO), "auth"), (QuotaError(SELF_ECHO), "quota")])
def test_t45_ca25_a_rejected_key_or_usage_limit_names_the_setting_and_skips_the_fast_model(
    configured_api, fake, error, code
):
    configured_api.configure(full_text_settings() | {"LLM_MODEL_FAST": FAST}, secrets=[FAKE_TEXT_KEY])
    fake.add_error(error)
    fake.add_response({"ok": True}, Usage(1, 1))

    response = _post(configured_api)

    (entry,) = response.json()["text"]
    assert (entry["ok"], entry["code"]) == (False, code)
    assert entry["setting_to_fix"] == ("LLM_API_KEY" if code == "auth" else None)
    assert "fictional provider text" not in json.dumps(response.json())
    assert len(fake.calls) == 1


def test_t45_rn08_an_unknown_fast_model_names_the_fast_model_setting(configured_api, fake):
    configured_api.configure(full_text_settings() | {"LLM_MODEL_FAST": FAST}, secrets=[FAKE_TEXT_KEY])
    fake.add_response({"ok": True}, Usage(9, 3))
    fake.add_error(ModelNotFound(SELF_ECHO, "LLM_MODEL_FAST"))

    main, fast = _post(configured_api).json()["text"]

    assert main["ok"] is True
    assert (fast["setting"], fast["code"], fast["setting_to_fix"]) == ("LLM_MODEL_FAST", "model_not_found", "LLM_MODEL_FAST")


def test_t45_rn09_each_attempt_is_recorded_as_usage_with_no_card(configured_api, fake):
    configured_api.configure(full_text_settings() | {"LLM_MODEL_FAST": FAST}, secrets=[FAKE_TEXT_KEY])
    fake.add_response({"ok": True}, Usage(9, 3, seconds=0.4, earlier_attempts=(Usage(0, 0, seconds=0.1),)))
    fake.add_error(ModelNotFound(SELF_ECHO, "LLM_MODEL_FAST"))

    _post(configured_api)

    rows = _records()
    assert [(r.model, r.input_tokens, r.outcome, r.card_id) for r in rows] == [
        ("fake-text-model-1", 0, "failed", None),
        ("fake-text-model-1", 9, "ok", None),
    ]


def test_t45_rn08_a_text_setting_to_fix_answers_config_invalid_and_calls_nothing(configured_api, monkeypatch):
    # The real factory decides, so no fake is installed; a provider call would need the network.
    configured_api.configure(full_text_settings(key=""))

    response = configured_api.request("POST", URL)

    error = response.json()["error"]
    assert response.status_code == 400
    assert (error["code"], error["setting"]) == ("config_invalid", "LLM_API_KEY")
    assert _records() == []
