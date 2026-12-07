"""Google text adapter: Gemini generateContent with structured JSON output.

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
from providers.errors import (
    AuthError,
    ContentRefused,
    InvalidResponse,
    ModelNotFound,
    ProviderError,
    QuotaError,
)
from providers.schema import validate_json

ENDPOINT_TEMPLATE = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
DEFAULT_MODEL_SETTING = "LLM_MODEL"
PROVIDER = "google"

# The model goes into the URL path, so only plain name characters: no slash, query or fragment.
_MODEL_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*")

_ROLES = {"user": "user", "assistant": "model"}

# Gemini 3 and later take `thinkingLevel`; Gemini 2.5 refuses it and takes `thinkingBudget` instead.
_LEVEL_MODEL = re.compile(r"gemini-(\d+)(?:\.\d+)?-")
_LEVEL_FROM_MAJOR = 3
_BUDGET_MODEL_PREFIXES = ("gemini-2.5-pro", "gemini-2.5-flash")
# Image models are not text models; Lite models think less than `low` by default, so the hint would add cost.
_NO_HINT_MARKS = ("-image", "-lite")
_THINKING_LEVEL = {EFFORT_LOW: "low", EFFORT_DEFAULT: None}
_THINKING_BUDGET = {EFFORT_LOW: 1024, EFFORT_DEFAULT: None}

# Gemini's own wire values; they belong to the provider format, not to the application's codes.
_WIRE_KEY_INVALID = "API_KEY_INVALID"
_WIRE_FAILED_PRECONDITION = "FAILED_PRECONDITION"
_WIRE_QUOTA_FAILURE = "type.googleapis.com/google.rpc.QuotaFailure"
_WIRE_DAILY_QUOTA = "PerDay"
_WIRE_FINISH_STOP = ("STOP", "FINISH_REASON_UNSPECIFIED", None)
_WIRE_FINISH_LIMIT = "MAX_TOKENS"
_WIRE_FINISH_REFUSED = ("SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION")


class GoogleTextAdapter:
    """Text adapter for Google; the key is held privately and sent only in the x-goog-api-key header."""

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
        return f"GoogleTextAdapter(model={self._model!r})"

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
        if not _MODEL_NAME.fullmatch(self._model):
            raise ModelNotFound(
                f"The provider does not know the model set in {self._model_setting}.", setting=self._model_setting
            )
        generation_config: dict[str, Any] = {
            "responseMimeType": "application/json",
            # The JSON Schema field keeps the key order, which is the order the model writes in.
            "responseJsonSchema": copy.deepcopy(schema),
        }
        thinking = _thinking_config(self._model, effort)
        if thinking is not None:
            generation_config["thinkingConfig"] = thinking
        if max_output_tokens is not None:
            # Covers thinking and visible output.
            generation_config["maxOutputTokens"] = max_output_tokens
        payload = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [_content(message) for message in messages],
            "generationConfig": generation_config,
        }
        response = transport.request(
            "POST",
            ENDPOINT_TEMPLATE.format(model=self._model),
            headers={"x-goog-api-key": self._api_key, "Content-Type": "application/json"},
            body=json.dumps(payload).encode("utf-8"),
            read_timeout=transport.TEXT_READ_TIMEOUT,
            model_setting=self._model_setting,
            is_quota_error=_is_quota_error,
            send=self._send,
            classify_error=_classify_error,
            clock=self._clock,
        )
        return _read_answer(response, schema)


def _content(message: dict[str, str]) -> dict[str, Any]:
    role = _ROLES.get(message["role"])
    if role is None:
        raise ValueError("A text message role must be user or assistant.")
    return {"role": role, "parts": [{"text": message["content"]}]}


def _thinking_config(model: str, effort: str) -> dict[str, Any] | None:
    """The thinking setting for the hint, or None when the model takes none or the hint is the default."""
    name = model.strip().lower()
    if any(mark in name for mark in _NO_HINT_MARKS):
        return None
    level_model = _LEVEL_MODEL.match(name)
    if level_model and int(level_model.group(1)) >= _LEVEL_FROM_MAJOR:
        level = _THINKING_LEVEL[effort]
        return {"thinkingLevel": level} if level is not None else None
    if name.startswith(_BUDGET_MODEL_PREFIXES):
        budget = _THINKING_BUDGET[effort]
        return {"thinkingBudget": budget} if budget is not None else None
    return None


def _read_answer(response: transport.HttpResponse, schema: dict[str, Any]) -> tuple[Any, Usage]:
    # Error messages are fixed texts: the response can echo the key or the user's text.
    timing = Usage(0, 0, seconds=response.seconds, earlier_attempts=response.earlier_attempts)
    answer = _parse_json(response.body)
    if not isinstance(answer, dict):
        raise InvalidResponse("The provider answer could not be read.", usage=timing)
    usage = _read_usage(answer.get("usageMetadata"), timing)

    feedback = answer.get("promptFeedback")
    if isinstance(feedback, dict) and feedback.get("blockReason"):
        raise ContentRefused("The provider refused to write this card.", usage=usage)
    candidates = answer.get("candidates")
    candidate = candidates[0] if isinstance(candidates, list) and candidates else None
    if not isinstance(candidate, dict):
        raise InvalidResponse("The provider answer had no content.", usage=usage)
    finish_reason = candidate.get("finishReason")
    if finish_reason in _WIRE_FINISH_REFUSED:
        raise ContentRefused("The provider refused to write this card.", usage=usage)
    if finish_reason == _WIRE_FINISH_LIMIT:
        raise InvalidResponse("The provider answer was cut off before it was complete.", usage=usage)
    if finish_reason not in _WIRE_FINISH_STOP:
        raise InvalidResponse("The provider answer was not complete.", usage=usage)
    text = _answer_text(candidate.get("content"))
    if text is None:
        raise InvalidResponse("The provider answer had no content.", usage=usage)

    data = _parse_json(text)
    if data is _UNREADABLE or validate_json(data, schema):
        raise InvalidResponse("The provider answer did not match the requested format.", usage=usage)
    return data, usage


def _answer_text(content: Any) -> str | None:
    """The visible text of a candidate, thought parts left out; None when there is none."""
    parts = content.get("parts") if isinstance(content, dict) else None
    if not isinstance(parts, list):
        return None
    texts = [
        part["text"]
        for part in parts
        if isinstance(part, dict) and isinstance(part.get("text"), str) and part.get("thought") is not True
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
    thoughts = _token_count(raw.get("thoughtsTokenCount"))
    return replace(
        timing,
        input_tokens=_token_count(raw.get("promptTokenCount")),
        # Thinking is billed as output but reported apart from the candidates.
        output_tokens=_token_count(raw.get("candidatesTokenCount")) + thoughts,
        cached_input_tokens=_token_count(raw.get("cachedContentTokenCount")),
        reasoning_tokens=thoughts,
    )


def _token_count(value: Any) -> int:
    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
        return value
    return 0


def _error_fields(response: transport.HttpResponse) -> tuple[Any, list[Any]]:
    """The `status` and `details` of a Google error body, or (None, []) when unreadable."""
    body = _parse_json(response.body)
    error = body.get("error") if isinstance(body, dict) else None
    if not isinstance(error, dict):
        return None, []
    details = error.get("details")
    return error.get("status"), details if isinstance(details, list) else []


def _is_quota_error(response: transport.HttpResponse) -> bool:
    """A 429 for a daily quota is the usage limit; a per-minute one is a rate limit."""
    _, details = _error_fields(response)
    for detail in details:
        if not isinstance(detail, dict) or detail.get("@type") != _WIRE_QUOTA_FAILURE:
            continue
        violations = detail.get("violations")
        for violation in violations if isinstance(violations, list) else []:
            quota_id = violation.get("quotaId") if isinstance(violation, dict) else None
            if isinstance(quota_id, str) and _WIRE_DAILY_QUOTA in quota_id:
                return True
    return False


def _classify_error(response: transport.HttpResponse) -> ProviderError | None:
    """Errors Google reports with a status other than the usual one; None keeps the default mapping."""
    if response.status == 402:
        return QuotaError("The provider account has no quota or credit left.")
    if response.status != 400:
        return None
    status, details = _error_fields(response)
    if any(isinstance(detail, dict) and detail.get("reason") == _WIRE_KEY_INVALID for detail in details):
        return AuthError("The provider rejected the API key.")
    # The free tier is not offered where the account is and billing is not enabled.
    if status == _WIRE_FAILED_PRECONDITION:
        return QuotaError("The provider account has no quota or credit left.")
    return None
