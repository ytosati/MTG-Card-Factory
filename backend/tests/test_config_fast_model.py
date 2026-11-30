"""The optional fast text model `LLM_MODEL_FAST` (task T184, spec RN-05, RN-08, CA-06, CA-78).

Assumed names, kept in one place:
- configuration field: `Config.llm_model_fast` (string, empty when unset);
- status field: `text_model_fast` (string or null), like `text_model`;
- the setting to fix is named `LLM_MODEL_FAST`.

An empty value is no setting to fix. A value equal to a configured key or
starting like one (`sk-`, `AIza`) is not kept, is named as a setting to fix
(`config_invalid`) and is never shown. Values are fictional.
"""

from pathlib import Path

import pytest

from tests.config_files import (
    FAKE_AIZA_MODEL_VALUE,
    FAKE_TEXT_KEY,
    clean_environment,  # noqa: F401 (fixture)
    full_text_settings,
    settings_named,
    write_settings,
)
from tests.configured_api import configured_api  # noqa: F401 (fixture)

SK_VALUE = "sk-fake-model-6666-PASTEDKEY-not-real-7777"
PLAIN_KEY = "fake-text-key-1212-NOPREFIX-not-real-3434"
VALID = "fake-fast-model-1"


def _load(directory, extra, **kwargs):
    from core.config import load_config

    return load_config(write_settings(directory, full_text_settings(**kwargs) | extra))


@pytest.mark.usefixtures("clean_environment")
class TestLoader:
    def test_t184_rn05_valid_value_is_read_and_needs_no_fix(self, tmp_path):
        """RN-05: a valid LLM_MODEL_FAST is read as written."""
        config = _load(tmp_path, {"LLM_MODEL_FAST": VALID})

        assert config.llm_model_fast == VALID
        assert config.settings_to_fix == ()

    @pytest.mark.parametrize(
        "extra",
        [{}, {"LLM_MODEL_FAST": ""}, {"LLM_MODEL_FAST": '" "'}],
        ids=["absent", "empty", "blank-quotes"],
    )
    def test_t184_rn05_empty_value_is_no_setting_to_fix(self, tmp_path, extra):
        """RN-05 / RN-08: the fast model is optional; empty or absent is not a setting to fix."""
        config = _load(tmp_path, extra)

        assert config.llm_model_fast == ""
        assert config.settings_to_fix == ()

    @pytest.mark.parametrize("value", [SK_VALUE, FAKE_AIZA_MODEL_VALUE])
    def test_t184_rn08_value_with_a_key_prefix_is_a_setting_to_fix_and_never_shown(self, tmp_path, value):
        """RN-08 / CA-78: a key-like LLM_MODEL_FAST is dropped, named once, and shown nowhere."""
        config = _load(tmp_path, {"LLM_MODEL_FAST": value})

        assert config.llm_model_fast == ""
        assert settings_named(config.settings_to_fix) == {"LLM_MODEL_FAST"}
        entries = [e for e in config.settings_to_fix if e.setting == "LLM_MODEL_FAST"]
        assert len(entries) == 1 and entries[0].code == "config_invalid"
        for text in (str(config), repr(config), *(e.message for e in config.settings_to_fix)):
            assert value not in text

    def test_t184_rn08_value_equal_to_a_key_is_a_setting_to_fix(self, tmp_path):
        """RN-08 / CA-78: a value equal to the text key (no known prefix) is dropped and named."""
        config = _load(tmp_path, {"LLM_MODEL_FAST": PLAIN_KEY}, key=PLAIN_KEY)

        assert config.llm_model_fast == ""
        assert settings_named(config.settings_to_fix) == {"LLM_MODEL_FAST"}
        for text in (str(config), repr(config), *(e.message for e in config.settings_to_fix)):
            assert PLAIN_KEY not in text

    def test_t184_rn08_a_bad_fast_model_does_not_touch_the_main_model(self, tmp_path):
        """RN-08: the main model and the keys stay in place when only the fast model is bad."""
        config = _load(tmp_path, {"LLM_MODEL_FAST": SK_VALUE})

        assert config.llm_model == "fake-text-model-1"
        assert config.llm_api_key.reveal() == FAKE_TEXT_KEY


@pytest.mark.django_db
class TestStatus:
    def _status(self, api):
        response = api.get("/api/status")
        assert response.status_code == 200
        return response.json()

    def test_t184_rn05_status_reports_a_valid_fast_model(self, configured_api):
        """RN-05: the status reports the fast model like text_model."""
        configured_api.configure(full_text_settings() | {"LLM_MODEL_FAST": VALID})

        body = self._status(configured_api)

        assert body["text_model_fast"] == VALID
        assert body["settings"] == []

    def test_t184_rn05_status_reports_null_when_empty_with_no_fix(self, configured_api):
        """RN-05 / RN-08: unset fast model is null and no setting to fix."""
        configured_api.configure(full_text_settings())

        body = self._status(configured_api)

        assert body["text_model_fast"] is None
        assert body["settings"] == []

    def test_t184_rn08_status_names_a_key_like_fast_model_and_never_shows_it(self, configured_api):
        """RN-08 / RN-06 / CA-78: key-like value is null, named once; the helper sweeps the response for it."""
        configured_api.configure(full_text_settings() | {"LLM_MODEL_FAST": SK_VALUE}, secrets=[SK_VALUE])

        body = self._status(configured_api)

        assert body["text_model_fast"] is None
        assert [e["setting"] for e in body["settings"]] == ["LLM_MODEL_FAST"]
        assert body["settings"][0]["code"] == "config_invalid"


def test_t184_rn05_configuration_template_documents_the_fast_model():
    """RN-05: .env.example has an empty LLM_MODEL_FAST line with a comment above it."""
    lines = (Path(__file__).resolve().parents[2] / ".env.example").read_text(encoding="utf-8").splitlines()

    index = next(i for i, line in enumerate(lines) if line.strip() == "LLM_MODEL_FAST=")
    assert index > 0 and lines[index - 1].lstrip().startswith("#")
