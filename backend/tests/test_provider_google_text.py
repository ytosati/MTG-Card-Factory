"""Google text adapter (task T42, spec RN-07, RN-08, RN-09, RN-10, CA-06, CA-25, CA-76).

Details: specs/plan.md, section 9.2. The same contract as the OpenAI adapter
(T40) with the call details of T177, against recorded fictional answers of the
Gemini generateContent API:

    POST https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent
    x-goog-api-key: <key>
    {"systemInstruction": {"parts": [{"text"}]},
     "contents": [{"role": "user" | "model", "parts": [{"text"}]}, ...],
     "generationConfig": {"responseMimeType": "application/json", "responseJsonSchema",
                          "maxOutputTokens"?, "thinkingConfig"?}}

    Answer: {"candidates": [{"content": {"role": "model", "parts": [{"text": "<json>"}]},
                             "finishReason": "STOP" | "MAX_TOKENS" | "SAFETY" | ...}],
             "promptFeedback"?: {"blockReason"},
             "usageMetadata": {"promptTokenCount", "candidatesTokenCount",
                               "cachedContentTokenCount"?, "thoughtsTokenCount"?}}
    Errors: {"error": {"code", "message", "status", "details": [...]}}

Every answer, key and card here is fictional and written by hand; nothing
reaches the network (the network guard would fail the test).
"""

import copy
import json
import traceback

import pytest

from providers import errors, transport
from providers.base import EFFORT_DEFAULT, EFFORT_LOW, TextAdapter, Usage
from providers.google_text import GoogleTextAdapter

# Fictional values that only look like keys.
FAKE_KEY = "AIzaSyFakeGoogleTextKey0000Zm9yVGVzdHNPbmx5Gg3"
MASKED_ECHO = "AIzaSy********************************Gg3"
BODY_SENTINEL = "google-body-sentinel-text"
MODEL = "gemini-3-flash-fictional"
ENDPOINT = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"

SYSTEM = "You design custom Commander cards. Answer only with JSON."
IDEA = "A red goblin who collects bells and rings them for haste."
MESSAGES = [{"role": "user", "content": IDEA}]

SCHEMA = {
    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "mana_cost": {"type": "string"},
        "mana_value": {"type": "integer"},
        "rarity": {"type": "string", "enum": ["common", "uncommon", "rare", "mythic"]},
        "keywords": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["name", "mana_cost", "mana_value", "rarity", "keywords"],
}

DRAFT = {
    "name": "Bellkeeper Goblin",
    "mana_cost": "{1}{R/P}",
    "mana_value": 2,
    "rarity": "uncommon",
    "keywords": ["Haste"],
}


# --- Helpers -------------------------------------------------------------------


class FakeSend:
    """Scripted stand-in for the standard-library sender; records every call."""

    def __init__(self, *outcomes):
        self.outcomes = list(outcomes)
        self.calls = []

    def __call__(self, method, url, headers, body, *, connect_timeout, read_timeout):
        self.calls.append(
            {
                "method": method,
                "url": url,
                "headers": dict(headers),
                "body": body,
                "connect_timeout": connect_timeout,
                "read_timeout": read_timeout,
            }
        )
        if not self.outcomes:
            raise AssertionError("the adapter sent more requests than scripted")
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, BaseException):
            raise outcome
        return outcome


class FakeClock:
    """Returns the scripted readings in order, so each attempt takes a known time."""

    def __init__(self, *readings):
        self.readings = list(readings)

    def __call__(self):
        return self.readings.pop(0)


def _adapter(send, *, model=MODEL, clock=None, **options):
    return GoogleTextAdapter(api_key=FAKE_KEY, model=model, send=send, clock=clock or FakeClock(*[0.0] * 8), **options)


def _http(status, payload):
    """An HttpResponse whose body is `payload` (dict -> JSON, str -> UTF-8, bytes as is)."""
    if isinstance(payload, dict):
        body = json.dumps(payload).encode("utf-8")
    elif isinstance(payload, str):
        body = payload.encode("utf-8")
    else:
        body = payload
    return transport.HttpResponse(status=status, headers={"Content-Type": "application/json"}, body=body)


def _answer(text, *, prompt=812, candidates=96, finish_reason="STOP", parts=None, **usage_details):
    """A recorded fictional generateContent answer."""
    return {
        "candidates": [
            {
                "content": {"role": "model", "parts": parts if parts is not None else [{"text": text}]},
                "finishReason": finish_reason,
                "index": 0,
            }
        ],
        "usageMetadata": {
            "promptTokenCount": prompt,
            "candidatesTokenCount": candidates,
            "totalTokenCount": prompt + candidates + usage_details.get("thoughtsTokenCount", 0),
            **usage_details,
        },
        "modelVersion": MODEL,
        "responseId": "fictional-response-0001",
    }


def _ok(data=DRAFT, **kwargs):
    return _http(200, _answer(json.dumps(data), **kwargs))


def _error_body(code, status, message, details=()):
    """A recorded fictional Google error body that echoes the key, as a rejected-key body can."""
    return {
        "error": {
            "code": code,
            "message": f"{message} Provided: {MASKED_ECHO}. {BODY_SENTINEL}. key={FAKE_KEY}",
            "status": status,
            "details": list(details),
        }
    }


def _quota_failure(quota_id):
    return {
        "@type": "type.googleapis.com/google.rpc.QuotaFailure",
        "violations": [
            {
                "quotaMetric": "generativelanguage.googleapis.com/generate_content_free_tier_requests",
                "quotaId": quota_id,
                "quotaValue": "50",
            }
        ],
    }


REJECTED_KEY = _error_body(
    400,
    "INVALID_ARGUMENT",
    "API key not valid. Please pass a valid API key.",
    [{"@type": "type.googleapis.com/google.rpc.ErrorInfo", "reason": "API_KEY_INVALID", "domain": "googleapis.com"}],
)
PERMISSION_DENIED = _error_body(403, "PERMISSION_DENIED", "Your API key was reported as leaked.")
UNKNOWN_MODEL = _error_body(404, "NOT_FOUND", f"models/{MODEL} is not found for API version v1beta.")
DAILY_QUOTA = _error_body(
    429,
    "RESOURCE_EXHAUSTED",
    "You exceeded your current quota, please check your plan and billing details.",
    [_quota_failure("GenerateRequestsPerDayPerProjectPerModel-FreeTier")],
)
RATE_LIMITED = _error_body(
    429,
    "RESOURCE_EXHAUSTED",
    "You exceeded your current quota, please check your plan and billing details.",
    [_quota_failure("GenerateRequestsPerMinutePerProjectPerModel-FreeTier"),
     {"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "17s"}],
)
CREDITS_DEPLETED = _error_body(402, "RESOURCE_EXHAUSTED", "Your Prepay credit balance is depleted.")
NO_FREE_TIER = _error_body(400, "FAILED_PRECONDITION", "User location is not supported for the API use without a billing account linked.")
BAD_ARGUMENT = _error_body(400, "INVALID_ARGUMENT", "Thinking level is not supported for this model.")
SERVER_ERROR = _error_body(503, "UNAVAILABLE", "The model is overloaded. Please try again later.")


def _assert_error_text_is_clean(error):
    """CA-06: neither the key, the masked echo nor the response body reaches any error text."""
    texts = [str(error), repr(error), *(str(arg) for arg in error.args)]
    texts.append("".join(traceback.format_exception(error)))
    for text in texts:
        assert FAKE_KEY not in text
        assert MASKED_ECHO not in text
        assert BODY_SENTINEL not in text
    assert str(error).strip(), "RN-10: the error carries a clear, non-empty message"


def _sent_json(send, index=0):
    return json.loads(send.calls[index]["body"].decode("utf-8"))


def _tokens(usage):
    return usage.input_tokens, usage.output_tokens


# --- Protocol, success and request shape ----------------------------------------


def test_rn07_the_google_adapter_implements_the_text_adapter_protocol():
    """RN-07: the Google adapter offers the same protocol as every text provider."""
    assert isinstance(_adapter(FakeSend()), TextAdapter)


def test_rn07_success_returns_the_parsed_json_and_the_reported_usage():
    """RN-07, RN-09: the data is the parsed JSON, the usage is read from usageMetadata."""
    send = FakeSend(_ok(prompt=1234, candidates=87))
    data, usage = _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == DRAFT
    assert usage == Usage(1234, 87)
    assert len(send.calls) == 1


def test_rn07_odd_characters_and_hybrid_symbols_survive_the_round_trip():
    """RN-07, RN-30: non-ASCII text, quotes and hybrid or Phyrexian symbols survive."""
    draft = dict(DRAFT, name="Sineira Goblin — “Ação” Æther", mana_cost="{2/W}{G/U}{R/P}{C}{X}")
    send = FakeSend(_http(200, _answer(json.dumps(draft, ensure_ascii=False))))
    data, _ = _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == draft


def test_rn07_the_request_posts_the_system_the_turns_and_the_json_schema():
    """RN-07 (plan 9.2): one POST to generateContent; the revision's assistant turn becomes a model turn,
    and the schema goes as JSON Schema with its property order kept."""
    messages = [
        {"role": "user", "content": "First idea."},
        {"role": "assistant", "content": json.dumps(DRAFT)},
        {"role": "user", "content": "Fix: the mana value does not match the cost."},
    ]
    send = FakeSend(_ok())
    _adapter(send).complete_json(SYSTEM, messages, SCHEMA)
    call = send.calls[0]
    assert call["method"] == "POST"
    assert call["url"] == ENDPOINT
    assert call["read_timeout"] == transport.TEXT_READ_TIMEOUT
    assert call["connect_timeout"] == transport.CONNECT_TIMEOUT
    sent = _sent_json(send)
    assert sent["systemInstruction"] == {"parts": [{"text": SYSTEM}]}
    assert sent["contents"] == [
        {"role": "user", "parts": [{"text": "First idea."}]},
        {"role": "model", "parts": [{"text": json.dumps(DRAFT)}]},
        {"role": "user", "parts": [{"text": "Fix: the mana value does not match the cost."}]},
    ]
    config = sent["generationConfig"]
    assert config["responseMimeType"] == "application/json"
    assert config["responseJsonSchema"] == SCHEMA
    assert list(config["responseJsonSchema"]["properties"]) == list(SCHEMA["properties"])


def test_rn07_the_callers_schema_and_messages_are_not_modified():
    """RN-07: the adapter never changes its arguments in place."""
    schema, messages = copy.deepcopy(SCHEMA), copy.deepcopy(MESSAGES)
    _adapter(FakeSend(_ok())).complete_json(SYSTEM, messages, schema)
    assert (schema, messages) == (SCHEMA, MESSAGES)


def test_ca06_the_key_travels_only_in_the_x_goog_api_key_header():
    """CA-06 (plan 9.2): the key goes in x-goog-api-key, never in the URL, the body or another header."""
    send = FakeSend(_ok())
    _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    call = send.calls[0]
    headers = {name.lower(): value for name, value in call["headers"].items()}
    assert headers["x-goog-api-key"] == FAKE_KEY
    assert "application/json" in headers["content-type"]
    assert FAKE_KEY not in call["url"]
    assert "key=" not in call["url"] and "?" not in call["url"]
    assert FAKE_KEY not in call["body"].decode("utf-8")
    assert all(FAKE_KEY not in value for name, value in headers.items() if name != "x-goog-api-key")


def test_ca06_the_adapter_repr_does_not_show_the_key():
    """CA-06: printing the adapter (in a log or a traceback) never shows the key."""
    adapter = _adapter(FakeSend())
    assert FAKE_KEY not in repr(adapter)
    assert FAKE_KEY not in str(adapter)


@pytest.mark.parametrize(
    "model",
    ["gemini-3-flash/../../v1/files", "gemini-3-flash?alt=sse", "gemini-3-flash#x", "../gemini", "gemini 3", ""],
    ids=["path", "query", "fragment", "dot-dot", "space", "empty"],
)
def test_rn08_a_model_name_that_would_change_the_url_is_never_sent(model):
    """RN-08 (plan 9.2): the model goes into the URL path, so a name with path, query or other
    characters is refused before any request, naming LLM_MODEL."""
    send = FakeSend()
    with pytest.raises(errors.ModelNotFound) as caught:
        _adapter(send, model=model).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.setting == "LLM_MODEL"
    assert send.calls == []


def test_rn10_a_server_error_then_success_is_retried_through_the_transport():
    """RN-10 (plan 9.2): the adapter goes through the shared transport, so one 5xx is retried."""
    send = FakeSend(_http(503, SERVER_ERROR), _ok())
    data, _ = _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == DRAFT
    assert len(send.calls) == 2


# --- Provider rejections (CA-25, CA-76) -------------------------------------------


@pytest.mark.parametrize(
    ("status", "payload"),
    [(400, REJECTED_KEY), (401, _error_body(401, "UNAUTHENTICATED", "Unauthenticated.")), (403, PERMISSION_DENIED)],
    ids=["400-api-key-invalid", "401", "403-permission-denied"],
)
def test_ca25_a_rejected_key_raises_auth_error(status, payload):
    """CA-25, RN-08: a rejected key is stated as such, and the message never shows the key."""
    send = FakeSend(_http(status, payload))
    with pytest.raises(errors.AuthError) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert len(send.calls) == 1
    _assert_error_text_is_clean(caught.value)


def test_ca76_an_unknown_model_raises_model_not_found_naming_llm_model():
    """CA-76, RN-08: the provider not knowing the model names the LLM_MODEL setting."""
    send = FakeSend(_http(404, UNKNOWN_MODEL))
    with pytest.raises(errors.ModelNotFound) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.setting == "LLM_MODEL"
    assert "LLM_MODEL" in str(caught.value)
    assert len(send.calls) == 1
    _assert_error_text_is_clean(caught.value)


def test_rn08_the_fast_adapter_names_llm_model_fast_for_an_unknown_model():
    """RN-08: an adapter built for the fast model names LLM_MODEL_FAST, not LLM_MODEL."""
    send = FakeSend(_http(404, UNKNOWN_MODEL))
    with pytest.raises(errors.ModelNotFound) as caught:
        _adapter(send, model_setting="LLM_MODEL_FAST").complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.setting == "LLM_MODEL_FAST"
    assert "LLM_MODEL_FAST" in str(caught.value)



@pytest.mark.parametrize(
    ("status", "payload"),
    [(429, DAILY_QUOTA), (402, CREDITS_DEPLETED), (400, NO_FREE_TIER)],
    ids=["429-daily-quota", "402-credits", "400-no-free-tier"],
)
def test_ca25_the_usage_limit_raises_quota_error(status, payload):
    """CA-25, RN-08: a daily quota, depleted credits or a missing billing account is the usage limit."""
    send = FakeSend(_http(status, payload))
    with pytest.raises(errors.QuotaError) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert len(send.calls) == 1
    _assert_error_text_is_clean(caught.value)


@pytest.mark.parametrize(
    "payload",
    [RATE_LIMITED, b"", b"<html>Too Many Requests</html>", b"\xff\xfe\x00", "[]", '{"error": {"details": "x"}}'],
    ids=["per-minute", "empty", "html", "not-utf8", "array", "string-details"],
)
def test_rn08_any_other_429_is_a_rate_limit_and_does_not_crash(payload):
    """RN-08 (plan 9.2): a per-minute limit, or a 429 whose body cannot be read, is rate_limited."""
    send = FakeSend(_http(429, payload))
    with pytest.raises(errors.ProviderUnavailable) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert not isinstance(caught.value, errors.QuotaError)
    assert caught.value.code == "rate_limited"


def test_rn10_an_unmapped_400_is_provider_rejected_naming_llm_model():
    """RN-10, RN-08 (T154): a 400 the adapter does not map is provider_rejected, names LLM_MODEL and is not retried."""
    send = FakeSend(_http(400, BAD_ARGUMENT))
    with pytest.raises(errors.ProviderRejected) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.code == "provider_rejected"
    assert caught.value.setting == "LLM_MODEL"
    assert len(send.calls) == 1
    _assert_error_text_is_clean(caught.value)


def test_rn10_a_persistent_server_error_raises_provider_unavailable():
    """RN-10: an outage becomes a clear ProviderUnavailable after one retry."""
    send = FakeSend(_http(503, SERVER_ERROR), _http(500, SERVER_ERROR))
    with pytest.raises(errors.ProviderUnavailable) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert len(send.calls) == 2
    _assert_error_text_is_clean(caught.value)


# --- Invalid answers and refusals carry the usage (RN-09, RN-10) -------------------


@pytest.mark.parametrize(
    "text",
    ["", "not json at all", '{"name": "Bellkeeper Goblin", "mana_cost": ', "```json\n{}\n```", f"{BODY_SENTINEL} {FAKE_KEY}"],
    ids=["empty", "prose", "truncated", "fenced", "echoes-key"],
)
def test_rn10_text_that_is_not_json_raises_invalid_response_with_its_usage(text):
    """RN-10, RN-09: unparseable text is an invalid response carrying the reported usage."""
    send = FakeSend(_http(200, _answer(text, prompt=700, candidates=12)))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert _tokens(caught.value.usage) == (700, 12)
    _assert_error_text_is_clean(caught.value)


@pytest.mark.parametrize(
    "data",
    [
        [],
        {key: value for key, value in DRAFT.items() if key != "mana_value"},
        dict(DRAFT, mana_value="2"),
        dict(DRAFT, rarity="legendary"),
        dict(DRAFT, keywords=["Haste", 7]),
    ],
    ids=["array", "missing-property", "integer-as-string", "outside-enum", "wrong-item-type"],
)
def test_rn10_json_that_does_not_match_the_schema_raises_invalid_response_with_its_usage(data):
    """RN-10 (plan 9.2): the JSON is checked against the schema before use; a mismatch carries the usage."""
    send = FakeSend(_ok(data, prompt=950, candidates=40))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert _tokens(caught.value.usage) == (950, 40)
    _assert_error_text_is_clean(caught.value)


def _answer_with(**changes):
    answer = _answer(json.dumps(DRAFT), prompt=300, candidates=0)
    for name, value in changes.items():
        if value is None:
            del answer[name]
        else:
            answer[name] = value
    return answer


@pytest.mark.parametrize(
    "answer",
    [
        _answer_with(candidates=None),
        _answer_with(candidates=[]),
        _answer_with(candidates="not a list"),
        _answer_with(candidates=[{"finishReason": "STOP"}]),
        _answer_with(candidates=[{"content": {"role": "model", "parts": []}, "finishReason": "STOP"}]),
        _answer_with(candidates=[{"content": {"parts": [{"text": 42}]}, "finishReason": "STOP"}]),
        _answer_with(candidates=[{"content": {"parts": [{"text": json.dumps(DRAFT)}]}, "finishReason": "OTHER"}]),
    ],
    ids=["no-candidates", "empty-candidates", "string-candidates", "no-content", "no-parts", "numeric-text", "other"],
)
def test_rn10_a_malformed_answer_raises_invalid_response_with_its_usage(answer):
    """RN-10, RN-09: an answer without readable, complete content is invalid and still carries the usage."""
    send = FakeSend(_http(200, answer))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert _tokens(caught.value.usage) == (300, 0)
    _assert_error_text_is_clean(caught.value)


@pytest.mark.parametrize("payload", [b"", b"<html>gateway</html>", b"\xff\xfe\x00", "[]", "null"])
def test_rn10_a_success_status_with_an_unreadable_body_raises_invalid_response(payload):
    """RN-10 edge: a 200 whose body is not a JSON object is invalid with zero tokens."""
    send = FakeSend(_http(200, payload))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert _tokens(caught.value.usage) == (0, 0)


def test_rn10_an_answer_cut_at_the_output_limit_is_invalid_with_its_thinking_billed():
    """RN-10, RN-09 (plan 9.2): MAX_TOKENS is InvalidResponse; the thinking tokens count as output."""
    answer = _answer('{"name": "Bellkeeper Goblin", "mana_co', prompt=880, candidates=96,
                     finish_reason="MAX_TOKENS", thoughtsTokenCount=7904)
    send = FakeSend(_http(200, answer))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA, max_output_tokens=8000)
    assert _tokens(caught.value.usage) == (880, 8000)


@pytest.mark.parametrize("finish_reason", ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"])
def test_rn10_an_answer_stopped_by_a_safety_filter_raises_content_refused_with_its_usage(finish_reason):
    """RN-10, RN-09: a candidate stopped for a policy reason is ContentRefused carrying the usage."""
    answer = _answer(f"{BODY_SENTINEL} {FAKE_KEY}", prompt=640, candidates=18, finish_reason=finish_reason)
    send = FakeSend(_http(200, answer))
    with pytest.raises(errors.ContentRefused) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert _tokens(caught.value.usage) == (640, 18)
    _assert_error_text_is_clean(caught.value)


def test_rn10_a_blocked_prompt_raises_content_refused_with_its_usage():
    """RN-10, RN-09: a prompt blocked before any candidate is ContentRefused carrying the prompt tokens."""
    answer = {"promptFeedback": {"blockReason": "PROHIBITED_CONTENT"}, "usageMetadata": {"promptTokenCount": 500}}
    send = FakeSend(_http(200, answer))
    with pytest.raises(errors.ContentRefused) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert _tokens(caught.value.usage) == (500, 0)


def test_rn07_thought_parts_are_left_out_of_the_answer():
    """RN-07: a thought summary part is not part of the JSON answer."""
    parts = [{"text": "Thinking about bells.", "thought": True}, {"text": json.dumps(DRAFT), "thoughtSignature": "c2ln"}]
    send = FakeSend(_http(200, _answer(None, parts=parts)))
    data, _ = _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == DRAFT


@pytest.mark.parametrize(
    "usage",
    [None, "lots", {}, {"promptTokenCount": "12", "candidatesTokenCount": 3}, {"promptTokenCount": -5}],
    ids=["null", "string", "empty", "string-count", "negative-count"],
)
def test_rn09_an_unreadable_usage_never_breaks_a_valid_answer(usage):
    """RN-09 edge: a valid answer with an unreadable usage still returns the data, with non-negative tokens."""
    answer = _answer(json.dumps(DRAFT))
    answer["usageMetadata"] = usage
    data, reported = _adapter(FakeSend(_http(200, answer))).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == DRAFT
    assert all(isinstance(count, int) and count >= 0 for count in _tokens(reported))


@pytest.mark.parametrize(
    "outcomes",
    [
        [(400, REJECTED_KEY)],
        [(403, PERMISSION_DENIED)],
        [(404, UNKNOWN_MODEL)],
        [(429, DAILY_QUOTA)],
        [(429, RATE_LIMITED)],
        [(400, BAD_ARGUMENT)],
        [(503, SERVER_ERROR), (502, SERVER_ERROR)],
        [(200, _answer(json.dumps({"name": f"{BODY_SENTINEL} {FAKE_KEY}"})))],
        [(200, f"{BODY_SENTINEL} {FAKE_KEY} {MASKED_ECHO}")],
    ],
    ids=["400-key", "403", "404", "429-quota", "429-rate", "400-other", "5xx", "schema-mismatch-echo", "raw-body-echo"],
)
def test_ca06_no_error_text_contains_the_key_or_the_response_body(outcomes):
    """CA-06, RN-06: whatever the provider answers, the error raised never contains the key,
    the masked echo or the provider's response body."""
    send = FakeSend(*(_http(status, payload) for status, payload in outcomes))
    with pytest.raises(errors.ProviderError) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    _assert_error_text_is_clean(caught.value)


# --- Call details: effort hint, output limit, seconds and usage details (T177) -------


@pytest.mark.parametrize(
    ("model", "expected"),
    [
        ("gemini-3-flash-preview", {"thinkingLevel": "low"}),
        ("gemini-3.1-pro-preview", {"thinkingLevel": "low"}),
        ("gemini-4-neon", {"thinkingLevel": "low"}),
        ("gemini-2.5-pro", {"thinkingBudget": 1024}),
        ("gemini-2.5-flash", {"thinkingBudget": 1024}),
        ("gemini-2.5-flash-lite", None),
        ("gemini-3.1-flash-lite", None),
        ("gemini-2.0-flash", None),
        ("gemini-flash-latest", None),
    ],
)
def test_t177_rn10_the_low_hint_reaches_the_request_only_for_a_model_that_accepts_it(model, expected):
    """RN-10 (plan 9.2): Gemini 3 and later get thinkingLevel low, Gemini 2.5 a small thinkingBudget;
    models that take neither, or think less by default, get no thinkingConfig."""
    send = FakeSend(_ok())
    _adapter(send, model=model).complete_json(SYSTEM, MESSAGES, SCHEMA, effort=EFFORT_LOW)
    assert _sent_json(send)["generationConfig"].get("thinkingConfig") == expected


def test_t177_the_default_hint_leaves_the_model_its_own_thinking_and_the_limit_is_sent():
    """Plan 9.2: the default hint sends no thinkingConfig; the output limit goes as maxOutputTokens."""
    send = FakeSend(_ok())
    _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA, effort=EFFORT_DEFAULT, max_output_tokens=16_000)
    config = _sent_json(send)["generationConfig"]
    assert "thinkingConfig" not in config
    assert config["maxOutputTokens"] == 16_000


def test_t177_rn09_a_successful_call_reports_its_seconds_and_the_cached_and_thinking_tokens():
    """RN-09: Usage carries the seconds of the call, the cached input and the thinking tokens,
    the thinking counted in the output as it is billed."""
    send = FakeSend(_ok(prompt=2405, candidates=388, cachedContentTokenCount=1920, thoughtsTokenCount=1000))
    _, usage = _adapter(send, clock=FakeClock(10.0, 13.5)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert usage == Usage(2405, 1388, seconds=3.5, cached_input_tokens=1920, reasoning_tokens=1000)


def test_t177_rn09_a_read_timeout_is_one_attempt_with_its_seconds():
    """RN-09, RN-10: the provider may have worked and billed, so a read timeout is not sent again."""
    send = FakeSend(transport.ReadTimeout(), _ok())
    with pytest.raises(errors.ProviderUnavailable) as caught:
        _adapter(send, clock=FakeClock(0.0, 180.0)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert len(send.calls) == 1
    assert caught.value.usage.attempts() == (Usage(0, 0, seconds=180.0),)


def test_t177_rn09_a_success_after_a_refused_connection_reports_both_attempts():
    """RN-09: the answered attempt's usage lists the refused attempt before it, with zero tokens."""
    send = FakeSend(ConnectionRefusedError("refused"), _ok())
    _, usage = _adapter(send, clock=FakeClock(0.0, 1.0, 2.0, 6.0)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert usage.attempts() == (Usage(0, 0, seconds=1.0), Usage(812, 96, seconds=4.0))


def test_t177_rn06_the_call_log_has_tokens_and_seconds_but_no_key_or_card_text(caplog):
    """RN-06, plan 9.2: cached and thinking tokens go to the log; the key and the texts never do."""
    send = FakeSend(_ok(prompt=2405, candidates=132, cachedContentTokenCount=1920, thoughtsTokenCount=256))
    with caplog.at_level("INFO", logger="providers.calls"):
        _adapter(send, clock=FakeClock(0.0, 2.25)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    text = "\n".join(record.getMessage() for record in caplog.records)
    assert "google" in text and "1920 cached" in text and "256 reasoning" in text and "2.25 s" in text
    for secret in (FAKE_KEY, IDEA, SYSTEM, DRAFT["name"]):
        assert secret not in text
