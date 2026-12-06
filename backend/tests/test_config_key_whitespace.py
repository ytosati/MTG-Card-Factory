"""Keys with whitespace or # are settings to fix (task T159, spec RN-08, CA-89).

In the configuration file only a line starting with `#` is a comment. A text or
image key that still contains a whitespace character or `#` after spaces and
quotes are removed is a setting to fix (`config_invalid`), never shown, and
never reaches a provider. An image key that is ignored (no `IMAGE_PROVIDER`)
is not checked.

Assumed behavior, kept in one place: a rejected key is not kept in the
configuration object (its `Secret` is empty), like a model that looks like a
key (T128). Values are fictional; keys only look like keys.

Tests for the Status screen, the generation and the connection test are in
tests/test_api_key_whitespace.py.
"""

import pytest

from tests.config_files import (
    FAKE_IMAGE_KEY,
    FAKE_TEXT_KEY,
    clean_environment,  # noqa: F401 (fixture)
    settings_named,
    write_env,
)

pytestmark = pytest.mark.usefixtures("clean_environment")

COMMENT = "my personal comment words"


def _load(directory, content):
    from core.config import load_config

    return load_config(write_env(directory, content))


def _text_file(key_line, extra=""):
    return f"LLM_PROVIDER=openai\n{key_line}\nLLM_MODEL=fake-text-model-1\n{extra}"


def _image_file(image_key_line):
    return (
        f"LLM_PROVIDER=openai\nLLM_API_KEY={FAKE_TEXT_KEY}\nLLM_MODEL=fake-text-model-1\n"
        "IMAGE_PROVIDER=google\nIMAGE_MODEL=fake-image-model-1\n"
        f"{image_key_line}\n"
    )


def _assert_nowhere(config, *values):
    texts = [str(config), repr(config), *(entry.message for entry in (*config.settings_to_fix, *config.notices))]
    for text in texts:
        for value in values:
            assert value not in text


@pytest.mark.parametrize(
    "line",
    [
        f"LLM_API_KEY={FAKE_TEXT_KEY} # {COMMENT}",
        f"LLM_API_KEY={FAKE_TEXT_KEY}\t{COMMENT}",
        f"LLM_API_KEY={FAKE_TEXT_KEY}#{COMMENT}",
        f'LLM_API_KEY="{FAKE_TEXT_KEY} {COMMENT}"',
        f"LLM_API_KEY={FAKE_TEXT_KEY[:12]} {FAKE_TEXT_KEY[12:]}",
    ],
    ids=["space-comment", "tab-comment", "hash-no-space", "quoted-with-space", "space-inside"],
)
def test_t159_ca89_text_key_with_whitespace_or_hash_is_a_setting_to_fix(tmp_path, line):
    """CA-89 / RN-08: a text key still holding whitespace or # is named, once, as a setting to fix and never shown."""
    config = _load(tmp_path, _text_file(line))

    assert settings_named(config.settings_to_fix) == {"LLM_API_KEY"}
    entries = [e for e in config.settings_to_fix if e.setting == "LLM_API_KEY"]
    assert len(entries) == 1 and entries[0].code == "config_invalid" and entries[0].message.strip()
    # The rejected key never reaches a provider: it is not kept.
    assert config.llm_api_key.reveal() == ""
    _assert_nowhere(config, FAKE_TEXT_KEY, COMMENT)


@pytest.mark.parametrize(
    "line",
    [
        f"LLM_API_KEY=  {FAKE_TEXT_KEY}  ",
        f'LLM_API_KEY=  "{FAKE_TEXT_KEY}"  ',
        f"LLM_API_KEY= '  {FAKE_TEXT_KEY}  ' ",
    ],
    ids=["spaces", "double-quotes", "single-quotes-inner-spaces"],
)
def test_t159_ca89_text_key_in_quotes_with_surrounding_spaces_is_accepted(tmp_path, line):
    """RN-08: spaces and quotes around a key are removed first; the clean key is kept and nothing is fixed."""
    config = _load(tmp_path, _text_file(line))

    assert config.settings_to_fix == ()
    assert config.llm_api_key.reveal() == FAKE_TEXT_KEY


def test_t159_rn05_a_line_starting_with_hash_is_still_a_comment(tmp_path):
    """RN-05 / T159: only a line starting with # is a comment, even after leading spaces."""
    config = _load(tmp_path, _text_file(f"LLM_API_KEY={FAKE_TEXT_KEY}", extra=f"   # LLM_API_KEY=other {COMMENT}\n"))

    assert config.settings_to_fix == ()
    assert config.llm_api_key.reveal() == FAKE_TEXT_KEY


@pytest.mark.parametrize("separator", [" # " + COMMENT, "#" + COMMENT, "\t" + COMMENT])
def test_t159_ca89_image_key_with_whitespace_or_hash_is_a_setting_to_fix(tmp_path, separator):
    """CA-89 / RN-08: with IMAGE_PROVIDER set, a bad image key is named, not kept (art unavailable); text keeps working."""
    config = _load(tmp_path, _image_file(f"IMAGE_API_KEY={FAKE_IMAGE_KEY}{separator}"))

    assert settings_named(config.settings_to_fix) == {"IMAGE_API_KEY"}
    assert config.image_api_key.reveal() == ""
    assert config.llm_api_key.reveal() == FAKE_TEXT_KEY
    assert config.llm_model == "fake-text-model-1"
    _assert_nowhere(config, FAKE_IMAGE_KEY, COMMENT)


def test_t159_ca89_bad_image_key_is_not_replaced_by_the_text_key(tmp_path):
    """CA-89 / RN-08: with the same provider for text and images, a bad image key is not swapped for the text key."""
    content = (
        f"LLM_PROVIDER=google\nLLM_API_KEY={FAKE_TEXT_KEY}\nLLM_MODEL=fake-text-model-1\n"
        f"IMAGE_PROVIDER=google\nIMAGE_MODEL=fake-image-model-1\nIMAGE_API_KEY={FAKE_IMAGE_KEY} # {COMMENT}\n"
    )
    config = _load(tmp_path, content)

    assert settings_named(config.settings_to_fix) == {"IMAGE_API_KEY"}
    assert config.image_api_key.reveal() == ""


def test_t159_ca89_image_key_in_quotes_with_surrounding_spaces_is_accepted(tmp_path):
    """RN-08: a quoted image key with spaces outside is accepted."""
    config = _load(tmp_path, _image_file(f'IMAGE_API_KEY =  "{FAKE_IMAGE_KEY}"  '))

    assert config.settings_to_fix == ()
    assert config.image_api_key.reveal() == FAKE_IMAGE_KEY


def test_t159_ca89_ignored_image_key_with_hash_is_not_reported(tmp_path):
    """T159: an image key ignored for lack of IMAGE_PROVIDER is not checked, so it is no setting to fix."""
    content = _text_file(f"LLM_API_KEY={FAKE_TEXT_KEY}", extra=f"IMAGE_API_KEY={FAKE_IMAGE_KEY} # {COMMENT}\n")
    config = _load(tmp_path, content)

    assert config.settings_to_fix == ()
    _assert_nowhere(config, FAKE_IMAGE_KEY, COMMENT)
