"""Anthropic text adapter: Messages API with structured outputs and prompt cache breakpoints.

Details: specs/plan.md, section 9.2.
"""

import copy
import json
import re
from collections.abc import Callable
from dataclasses import replace
from typing import Any

from providers import transport
from providers.base import EFFORT_DEFAULT, EFFORT_LOW, Usage
from providers.call_log import log_text_call
from providers.errors import ContentRefused, InvalidResponse, ProviderError, QuotaError
from providers.schema import validate_json

ENDPOINT = "https://api.anthropic.com/v1/messages"
API_VERSION = "2026-10-21"
DEFAULT_MODEL_SETTING = "LLM_MODEL"
PROVIDER = "anthropic"

# The Messages API requires an output limit; this one serves a call that sets none.
MAX_TOKENS_WHEN_UNSET = 16_000

# Models that accept `output_config.effort` (plan section 9.2): these 4.x releases by
# name prefix, and every model of generation 5 or later.
_EFFORT_MODEL_PREFIXES = (
    "claude-opus-4-5",
    "claude-opus-4-6",
    "claude-opus-4-7",
    "claude-opus-4-8",
    "claude-sonnet-4-6",
    "claude-mythos-preview",
)
_GENERATION = re.compile(r"claude-[a-z]+-(\d+)")
_FIRST_EFFORT_GENERATION = 5
# The default hint sends nothing, so the model keeps its own default effort.
_EFFORT = {EFFORT_LOW: "low", EFFORT_DEFAULT: None}

_CACHE_BREAKPOINT = {"type": "ephemeral"}

# Anthropic's own wire values; they belong to the wire format, not to the application's codes.
_WIRE_SPEND_CAP = "enforced_spend_limit_reached"
_WIRE_INVALID_REQUEST = "invalid_request_error"
_WIRE_OWN_SPEND_LIMIT = "You have reached your specified"
_STOP_REFUSAL = "refusal"
_STOPS_CUT_OFF = ("max_tokens", "model_context_window_exceeded")


class AnthropicTextAdapter:
    """Text adapter for Anthropic; the key is held privately and sent only in the x-api-key header."""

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
        return f"AnthropicTextAdapter(model={self._model!r})"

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
        output_config: dict[str, Any] = {"format": {"type": "json_schema", "schema": _closed_schema(schema)}}
        level = _EFFORT[effort]
        if level is not None and _accepts_effort(self._model):
            output_config["effort"] = level
        payload = {
            "model": self._model,
            "max_tokens": max_output_tokens if max_output_tokens is not None else MAX_TOKENS_WHEN_UNSET,
            "system": [{"type": "text", "text": system, "cache_control": dict(_CACHE_BREAKPOINT)}],
            "messages": _with_candidates_breakpoint(messages),
            "output_config": output_config,
        }
        response = transport.request(
            "POST",
            ENDPOINT,
            headers={
                "x-api-key": self._api_key,
                "anthropic-version": API_VERSION,
                "content-type": "application/json",
            },
            body=json.dumps(payload).encode("utf-8"),
            read_timeout=transport.TEXT_READ_TIMEOUT,
            model_setting=self._model_setting,
            is_quota_error=_is_quota_error,
            send=self._send,
            classify_error=_classify_error,
            clock=self._clock,
        )
        return _read_message(response, schema)


def _accepts_effort(model: str) -> bool:
    name = model.strip().lower()
    if name.startswith(_EFFORT_MODEL_PREFIXES):
        return True
    generation = _GENERATION.match(name)
    return generation is not None and int(generation.group(1)) >= _FIRST_EFFORT_GENERATION


def _with_candidates_breakpoint(messages: list[dict[str, str]]) -> list[dict[str, Any]]:
    """A copy of `messages` whose first user message ends with a cache breakpoint.

    That message ends with the candidates, and the revision repeats it as its own first
    message, so the revision can read the draft's prefix from the cache (plan section 9.2).
    """
    sent: list[dict[str, Any]] = copy.deepcopy(messages)
    if sent and sent[0].get("role") == "user" and isinstance(sent[0].get("content"), str):
        sent[0]["content"] = [
            {"type": "text", "text": sent[0]["content"], "cache_control": dict(_CACHE_BREAKPOINT)}
        ]
    return sent


def _closed_schema(schema: dict[str, Any]) -> dict[str, Any]:
    """A copy of `schema` as structured outputs demand: every object closed and every property required."""
    closed = copy.deepcopy(schema)
    _close_objects(closed)
    return closed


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


def _read_message(response: transport.HttpResponse, schema: dict[str, Any]) -> tuple[Any, Usage]:
    # Error messages are fixed texts: the response can echo the key or the user's text.
    timing = Usage(0, 0, seconds=response.seconds, earlier_attempts=response.earlier_attempts)
    message = _parse_json(response.body)
    if not isinstance(message, dict):
        raise InvalidResponse("The provider answer could not be read.", usage=timing)
    usage = _read_usage(message.get("usage"), timing)

    stop_reason = message.get("stop_reason")
    if stop_reason == _STOP_REFUSAL:
        raise ContentRefused("The provider refused to write this card.", usage=usage)
    if stop_reason in _STOPS_CUT_OFF:
        raise InvalidResponse("The provider answer was cut off before it was complete.", usage=usage)
    text = _answer_text(message.get("content"))
    if text is None:
        raise InvalidResponse("The provider answer had no content.", usage=usage)

    data = _parse_json(text)
    if data is _UNREADABLE or validate_json(data, schema):
        raise InvalidResponse("The provider answer did not match the requested format.", usage=usage)
    return data, usage


def _answer_text(content: Any) -> str | None:
    """The text blocks of the answer joined, or None; thinking blocks come before them and are skipped."""
    if not isinstance(content, list):
        return None
    texts = [
        block["text"]
        for block in content
        if isinstance(block, dict) and block.get("type") == "text" and isinstance(block.get("text"), str)
    ]
    return "".join(texts) if texts else None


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
    cache_read = _token_count(raw.get("cache_read_input_tokens"))
    # Anthropic's input_tokens leaves out the tokens read from or written to the cache.
    uncached = _token_count(raw.get("input_tokens")) + _token_count(raw.get("cache_creation_input_tokens"))
    return replace(
        timing,
        input_tokens=uncached + cache_read,
        output_tokens=_token_count(raw.get("output_tokens")),
        cached_input_tokens=cache_read,
    )


def _token_count(value: Any) -> int:
    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
        return value
    return 0


def _error_fields(response: transport.HttpResponse) -> tuple[Any, Any, Any]:
    """The `type`, `message` and `details.error_code` of an Anthropic error body; None for each one unreadable."""
    body = _parse_json(response.body)
    error = body.get("error") if isinstance(body, dict) else None
    if not isinstance(error, dict):
        return None, None, None
    details = error.get("details")
    code = details.get("error_code") if isinstance(details, dict) else None
    return error.get("type"), error.get("message"), code


def _is_quota_error(response: transport.HttpResponse) -> bool:
    return _error_fields(response)[2] == _WIRE_SPEND_CAP


def _classify_error(response: transport.HttpResponse) -> ProviderError | None:
    """Quota errors Anthropic reports with a status other than 429; None keeps the default mapping."""
    if response.status == 402:
        return QuotaError("The provider account has no quota or credit left.")
    if response.status == 400:
        error_type, message, _ = _error_fields(response)
        # A spend limit the account set itself is a 400 told apart only by its message.
        own_limit = isinstance(message, str) and message.startswith(_WIRE_OWN_SPEND_LIMIT)
        if error_type == _WIRE_INVALID_REQUEST and own_limit:
            return QuotaError("The provider account has no quota or credit left.")
    return None
