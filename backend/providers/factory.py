"""Provider factory: the only place that turns the configuration into an adapter.

Details: specs/plan.md, sections 8 and 9.2. Call sites look up
`factory.text_adapter()` (or `text_adapter(fast=True)`) when they run, so tests can replace it with the fake.
"""

from dataclasses import dataclass

from core.config import ENV_FILE_SETTING, get_config
from core.errors import CODE_CONFIG_INVALID
from providers.anthropic_text import AnthropicTextAdapter
from providers.base import TextAdapter
from providers.google_text import GoogleTextAdapter
from providers.openai_text import OpenAITextAdapter

# Settings whose problems block text; image settings and APP_PORT do not (spec RN-08).
_TEXT_SETTINGS = (ENV_FILE_SETTING, "LLM_PROVIDER", "LLM_API_KEY", "LLM_MODEL", "LLM_MODEL_FAST")

_TEXT_ADAPTERS = {"openai": OpenAITextAdapter, "anthropic": AnthropicTextAdapter, "google": GoogleTextAdapter}


@dataclass(frozen=True)
class AdapterResult:
    """An adapter with the provider and model it was built for, or the error code, setting and
    message that explain why there is none."""

    adapter: TextAdapter | None
    code: str | None = None
    setting: str | None = None
    message: str | None = None
    provider: str | None = None
    model: str | None = None


def text_adapter(fast: bool = False) -> AdapterResult:
    """The text adapter for the current `.env`, read again on every call (spec RN-08); never calls a provider.

    `fast=True` gives the adapter of the steps that need less reasoning: the same provider and key
    with the fast text model, or the main model when none is set (spec RN-05).
    """
    config = get_config()
    for issue in config.settings_to_fix:
        if issue.setting in _TEXT_SETTINGS:
            return AdapterResult(adapter=None, code=CODE_CONFIG_INVALID, setting=issue.setting, message=issue.message)
    # The loader accepts only the providers that have an adapter here (spec RN-05, RN-08).
    adapter_class = _TEXT_ADAPTERS[config.llm_provider]
    # A provider error from the fast model names the fast model's setting (spec RN-08).
    use_fast = fast and bool(config.llm_model_fast)
    model = config.llm_model_fast if use_fast else config.llm_model
    setting = "LLM_MODEL_FAST" if use_fast else "LLM_MODEL"
    adapter = adapter_class(api_key=config.llm_api_key.reveal(), model=model, model_setting=setting)
    return AdapterResult(adapter=adapter, provider=config.llm_provider, model=model)
