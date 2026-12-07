"""OpenAI text adapter: Chat Completions with Structured Outputs.

Details: specs/plan.md, section 9.2.
"""

import copy
import json
from collections.abc import Callable
from dataclasses import replace
from typing import Any

from providers import transport
from providers.base import EFFORT_DEFAULT, EFFORT_LOW, Usage
from providers.call_log import log_text_call
from providers.errors import (
    AuthError,
    ContentRefused,
    InvalidResponse,
    ModelNotFound,
    ProviderError,
)
from providers.schema import validate_json

ENDPOINT = "https://api.openai.com/v1/chat/completions"
SCHEMA_NAME = "card_factory_response"
DEFAULT_MODEL_SETTING = "LLM_MODEL"
PROVIDER = "openai"

# Reasoning models, by model-name prefix; only they accept `reasoning_effort` (plan section 9.2).
_REASONING_MODEL_PREFIXES = ("o1", "o3", "o4", "gpt-5", "gpt-6")
# The chat variants of those families (such as gpt-5-chat-latest) are not reasoning models.
_NON_REASONING_MARK = "-chat"
# The first o1 releases are reasoning models that refuse `reasoning_effort`.
_NO_EFFORT_PREFIXES = ("o1-mini", "o1-preview")
# The default hint sends nothing, so the model keeps its own default effort.
_REASONING_EFFORT = {EFFORT_LOW: "low", EFFORT_DEFAULT: None}

# OpenAI's own error codes; they belong to the wire format, not to the application's codes.
_WIRE_MODEL_NOT_FOUND = "model_not_found"
_WIRE_INVALID_API_KEY = "invalid_api_key"


class OpenAITextAdapter:
    """Text adapter for OpenAI; the key is held privately and sent only as a bearer header."""

    def __init__(
        self,
        api_key: str,
        model: str,
        model_setting: str = DEFAULT_MODEL_SETTING,
        send: transport.Sender | None = None,
        clock: Callable[[], float] | None = None,
    ):
        self._api_key = api_key
        self._model = model
        self._model_setting = model_setting
        self._send = send
        self._clock = clock

    def __repr__(self) -> str:
        return f"OpenAITextAdapter(model={self._model!r})"

    __str__ = __repr__

    def complete_json(
        self,
        system: str,
        messages: list[dict[str, str]],
        schema: dict[str, Any],
        *,
        effort: str = EFFORT_DEFAULT,
        max_output_tokens: int | None = None,
    ) -> tuple[Any, Usage]:
        try:
            data, usage = self._complete_json(system, messages, schema, effort, max_output_tokens)
        except ProviderError as error:
            log_text_call(PROVIDER, self._model, error.usage, error.code)
            raise
        log_text_call(PROVIDER, self._model, usage, "ok")
        return data, usage

    def _complete_json(
        self,
        system: str,
        messages: list[dict[str, str]],
        schema: dict[str, Any],
        effort: str,
        max_output_tokens: int | None,
    ) -> tuple[Any, Usage]:
        reasoning_effort = _REASONING_EFFORT[effort]
        payload: dict[str, Any] = {
            "model": self._model,
            # "system" rather than "developer": every chat model accepts it, and
            # newer models treat it as a developer message.
            "messages": [{"role": "system", "content": system}, *copy.deepcopy(messages)],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": SCHEMA_NAME, "schema": _strict_schema(schema), "strict": True},
            },
        }
        if reasoning_effort is not None and _accepts_reasoning_effort(self._model):
            payload["reasoning_effort"] = reasoning_effort
        if max_output_tokens is not None:
            # Covers reasoning and visible output; max_tokens is refused by reasoning models.
            payload["max_completion_tokens"] = max_output_tokens
        response = transport.request(
            "POST",
            ENDPOINT,
            headers={"Authorization": f"Bearer {self._api_key}", "Content-Type": "application/json"},
            body=json.dumps(payload).encode("utf-8"),
            read_timeout=transport.TEXT_READ_TIMEOUT,
            model_setting=self._model_setting,
            is_quota_error=_is_quota_error,
            send=self._send,
            classify_error=lambda response: _classify_error(response, self._model_setting),
            clock=self._clock,
        )
        return _read_completion(response, schema)


def _accepts_reasoning_effort(model: str) -> bool:
    name = model.strip().lower()
    return (
        name.startswith(_REASONING_MODEL_PREFIXES)
        and not name.startswith(_NO_EFFORT_PREFIXES)
        and _NON_REASONING_MARK not in name
    )


def _strict_schema(schema: dict[str, Any]) -> dict[str, Any]:
    """A copy of `schema` as strict mode demands: every object closed and every property required."""
    strict = copy.deepcopy(schema)
    _close_objects(strict)
    return strict


def _close_objects(node: Any) -> None:
    if isinstance(node, dict):
        if node.get("type") == "object":
            properties = node.setdefault("properties", {})
            node["required"] = list(properties)
            node["additionalProperties"] = False
        for value in node.values():
            _close_objects(value)
    elif isinstance(node, list):
        for item in node:
            _close_objects(item)


def _read_completion(response: transport.HttpResponse, schema: dict[str, Any]) -> tuple[Any, Usage]:
    # Error messages are fixed texts: the response can echo the key or the user's text.
    timing = Usage(0, 0, seconds=response.seconds, earlier_attempts=response.earlier_attempts)
    completion = _parse_json(response.body)
    if not isinstance(completion, dict):
        raise InvalidResponse("The provider answer could not be read.", usage=timing)
    usage = _read_usage(completion.get("usage"), timing)

    choices = completion.get("choices")
    choice = choices[0] if isinstance(choices, list) and choices else None
    if not isinstance(choice, dict):
        raise InvalidResponse("The provider answer had no content.", usage=usage)
    message = choice.get("message")
    finish_reason = choice.get("finish_reason")
    refusal = message.get("refusal") if isinstance(message, dict) else None
    if (isinstance(refusal, str) and refusal.strip()) or finish_reason == "content_filter":
        raise ContentRefused("The provider refused to write this card.", usage=usage)
    if finish_reason == "length":
        raise InvalidResponse("The provider answer was cut off before it was complete.", usage=usage)
    content = message.get("content") if isinstance(message, dict) else None
    if not isinstance(content, str):
        raise InvalidResponse("The provider answer had no content.", usage=usage)

    data = _parse_json(content)
    if data is _UNREADABLE or validate_json(data, schema):
        raise InvalidResponse("The provider answer did not match the requested format.", usage=usage)
    return data, usage


_UNREADABLE = object()


def _parse_json(text: bytes | str) -> Any:
    """The parsed JSON, or _UNREADABLE; the parser's own error is not kept, as it can quote the text."""
    try:
        return json.loads(text)
    except (ValueError, RecursionError):
        return _UNREADABLE


def _read_usage(raw: Any, timing: Usage) -> Usage:
    """The reported tokens on top of `timing`, which holds the seconds and the earlier attempts."""
    if not isinstance(raw, dict):
        return timing
    return replace(
        timing,
        input_tokens=_token_count(raw.get("prompt_tokens")),
        output_tokens=_token_count(raw.get("completion_tokens")),
        cached_input_tokens=_token_count(_detail(raw, "prompt_tokens_details", "cached_tokens")),
        reasoning_tokens=_token_count(_detail(raw, "completion_tokens_details", "reasoning_tokens")),
    )


def _detail(raw: dict[str, Any], group: str, name: str) -> Any:
    details = raw.get(group)
    return details.get(name) if isinstance(details, dict) else None


def _token_count(value: Any) -> int:
    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
        return value
    return 0


def _error_fields(response: transport.HttpResponse) -> tuple[Any, Any]:
    """The `code` and `type` of an OpenAI error body, or (None, None) when unreadable."""
    body = _parse_json(response.body)
    error = body.get("error") if isinstance(body, dict) else None
    if not isinstance(error, dict):
        return None, None
    return error.get("code"), error.get("type")


def _is_quota_error(response: transport.HttpResponse) -> bool:
    return "insufficient_quota" in _error_fields(response)


def _classify_error(response: transport.HttpResponse, model_setting: str) -> ProviderError | None:
    """Errors OpenAI reports with a status other than the usual one; None keeps the default mapping."""
    if response.status not in (400, 403):
        return None
    code, _ = _error_fields(response)
    # A 403 with this code means the project has no access to the model, not a rejected key.
    if code == _WIRE_MODEL_NOT_FOUND:
        return ModelNotFound(f"The provider does not know the model set in {model_setting}.", setting=model_setting)
    if response.status == 400 and code == _WIRE_INVALID_API_KEY:
        return AuthError("The provider rejected the API key.")
    return None
