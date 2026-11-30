"""CA-89 through the API: a key with whitespace or # (task T159, spec RN-06, RN-08, CA-89).

Given a text key followed on the same line by a space and a comment, the Status
names the text key setting to fix without showing the key, and a generation or
a connection test calls no provider and creates no card. Given an image
provider and an image key with a #, art is unavailable and names the image key
setting while text generation keeps working.

CONNECTION TEST (task T45): `POST /api/status/connection-test` does not exist
yet. `test_t159_ca89_connection_test_*` is written against that path and fails
with a 404 until T45 is done; the T45 implementer must make it pass. The result
shape is not fixed here: the test only requires that the setting name appears
in the answer, that no provider is called and that no key is echoed.

Values are fictional; keys only look like keys.
"""

import pytest

from tests.config_files import FAKE_IMAGE_KEY, FAKE_TEXT_KEY
from tests.configured_api import configured_api  # noqa: F401 (fixture)
from tests.generation_api_helpers import (
    GENERATIONS_URL,
    GREEN_WHITE_REQUEST,
    MODEL,
    PROVIDER,
    install_fake,
    script_approved,
    seed_catalog,
)
from tests.job_helpers import inline_runner
from tests.setup_api_helpers import mark_ready

pytestmark = pytest.mark.django_db

STATUS_URL = "/api/status"
CONNECTION_TEST_URL = "/api/status/connection-test"
COMMENT = "my personal comment words"
BAD_TEXT_KEY_LINE = f"{FAKE_TEXT_KEY} # {COMMENT}"
BAD_IMAGE_KEY_LINE = f"{FAKE_IMAGE_KEY} # {COMMENT}"


def _env(key_line=FAKE_TEXT_KEY, image_key_line=None):
    text = f"LLM_PROVIDER={PROVIDER}\nLLM_API_KEY={key_line}\nLLM_MODEL={MODEL}\n"
    if image_key_line is not None:
        text += f"IMAGE_PROVIDER=google\nIMAGE_API_KEY={image_key_line}\nIMAGE_MODEL=fake-image-model-1\n"
    return text


@pytest.fixture
def api(configured_api):
    mark_ready()
    with inline_runner():
        yield configured_api


@pytest.fixture
def real_provider_calls(monkeypatch):
    """Every call that reaches the real OpenAI adapter; it fails the call instead of going out."""
    from providers import openai_text

    calls = []

    def refuse(self, *args, **kwargs):
        calls.append(args)
        raise AssertionError("A provider was called.")

    monkeypatch.setattr(openai_text.OpenAITextAdapter, "complete_json", refuse)
    return calls


def _settings(body, code="config_invalid"):
    return {e["setting"] for e in body["settings"] if e["code"] == code}


def _nothing_created():
    from cards.models import Card, CardVersion

    assert Card.objects.count() == 0 and CardVersion.objects.count() == 0


def test_t159_ca89_status_names_the_text_key_without_showing_it(api):
    """CA-89 / RN-06: Status names LLM_API_KEY as the setting to fix; neither the key nor the comment appears."""
    api.configure(text=_env(BAD_TEXT_KEY_LINE), secrets=[FAKE_TEXT_KEY])

    response = api.get(STATUS_URL)  # the helper also sweeps the response for the key

    assert response.status_code == 200
    assert _settings(response.json()) == {"LLM_API_KEY"}
    assert COMMENT not in response.content.decode()


def test_t159_ca89_generation_with_a_bad_text_key_calls_no_provider_and_creates_no_card(api, real_provider_calls):
    """CA-89: a generation answers config_invalid naming LLM_API_KEY; no provider call, no job, no card."""
    seed_catalog()
    api.configure(text=_env(BAD_TEXT_KEY_LINE), secrets=[FAKE_TEXT_KEY])

    response = api.request("POST", GENERATIONS_URL, data=GREEN_WHITE_REQUEST)

    error = response.json()["error"]
    assert 400 <= response.status_code < 500
    assert error["code"] == "config_invalid" and error["setting"] == "LLM_API_KEY"
    assert real_provider_calls == []
    _nothing_created()


def test_t159_ca89_connection_test_with_a_bad_text_key_calls_no_provider_and_creates_no_card(api, real_provider_calls):
    """CA-89 (needs T45): the connection test names LLM_API_KEY and calls no provider.

    The endpoint is added by T45; until then this fails with 404.
    """
    api.configure(text=_env(BAD_TEXT_KEY_LINE), secrets=[FAKE_TEXT_KEY])

    response = api.request("POST", CONNECTION_TEST_URL)

    assert response.status_code not in (404, 405, 500), response.content[:300]
    assert "LLM_API_KEY" in response.content.decode()
    assert real_provider_calls == []
    _nothing_created()


def test_t159_ca89_bad_image_key_names_the_image_key_and_text_generation_keeps_working(api, monkeypatch):
    """CA-89: with IMAGE_PROVIDER set and an image key with a #, Status names IMAGE_API_KEY (art unavailable)
    and a text generation still starts."""
    rows = seed_catalog()
    api.configure(text=_env(image_key_line=BAD_IMAGE_KEY_LINE), secrets=[FAKE_IMAGE_KEY])

    body = api.get(STATUS_URL).json()
    assert _settings(body) == {"IMAGE_API_KEY"}
    assert body["text_key_configured"] is True

    from providers import factory

    result = factory.text_adapter()
    assert result.adapter is not None and result.code is None

    fake = install_fake(monkeypatch)
    script_approved(fake, rows)
    response = api.request("POST", GENERATIONS_URL, data=GREEN_WHITE_REQUEST)
    assert response.status_code == 202, response.content[:300]


def test_t159_ca89_ignored_image_key_with_hash_is_not_reported_by_status(api):
    """T159: with no IMAGE_PROVIDER the image key is ignored and not checked: no setting to fix."""
    api.configure(text=_env() + f"IMAGE_API_KEY={BAD_IMAGE_KEY_LINE}\n", secrets=[FAKE_IMAGE_KEY])

    assert _settings(api.get(STATUS_URL).json()) == set()


def test_t159_ca89_key_in_quotes_with_surrounding_spaces_is_accepted_by_status(api):
    """T159: a quoted key with spaces outside is a good key; Status reports it set and nothing to fix."""
    api.configure(text=_env(f'  "{FAKE_TEXT_KEY}"  '))

    body = api.get(STATUS_URL).json()

    assert _settings(body) == set()
    assert body["text_key_configured"] is True
