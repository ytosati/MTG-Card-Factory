"""Anthropic text adapter (task T41, spec RN-07, RN-08, RN-09, RN-10, CA-06, CA-25, CA-76).

Details: specs/plan.md, section 9.2. The same contract as the OpenAI adapter
(T40) with the call details of T177, against recorded fictional answers of the
Messages API:

    POST https://api.anthropic.com/v1/messages
    x-api-key: <key>, anthropic-version: <version>
    {"model", "max_tokens", "system": [text block with cache_control],
     "messages": [first user message as one text block with cache_control, ...],
     "output_config": {"format": {"type": "json_schema", "schema"}, "effort"?}}

    Answer: {"content": [thinking blocks..., {"type": "text", "text": "<json>"}],
             "stop_reason": "end_turn" | "max_tokens" | "refusal" | ...,
             "usage": {"input_tokens", "output_tokens",
                       "cache_creation_input_tokens", "cache_read_input_tokens"}}
    Errors: {"type": "error", "error": {"type", "message", "details"?}, "request_id"}

Every answer, key and card here is fictional and written by hand; nothing
reaches the network (the network guard would fail the test).
"""

import copy
import json
import traceback

import pytest

from providers import errors, transport
from providers.anthropic_text import API_VERSION, ENDPOINT, MAX_TOKENS_WHEN_UNSET, AnthropicTextAdapter
from providers.base import EFFORT_DEFAULT, EFFORT_LOW, TextAdapter, Usage

# Fictional values that only look like keys.
FAKE_KEY = "sk-ant-api03-fakeAnthropicTextKey0000Zm9yVGVzdHNPbmx5Tt7"
MASKED_ECHO = "sk-ant-api03-****************************Tt7"
BODY_SENTINEL = "anthropic-body-sentinel-text"
MODEL = "claude-sonnet-5"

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

NESTED_SCHEMA = {
    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "faces": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "face_name": {"type": "string"},
                    "stats": {
                        "type": "object",
                        "properties": {"power": {"type": "integer"}, "toughness": {"type": "integer"}},
                        "required": ["power", "toughness"],
                    },
                },
                "required": ["face_name", "stats"],
            },
        },
    },
    "required": ["name", "faces"],
}

NESTED_DRAFT = {
    "name": "Twin Bellkeepers",
    "faces": [{"face_name": "Bellkeeper Dawn", "stats": {"power": 2, "toughness": 1}}],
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
    return AnthropicTextAdapter(api_key=FAKE_KEY, model=model, send=send, clock=clock, **options)


def _http(status, payload):
    """An HttpResponse whose body is `payload` (dict -> JSON, str -> UTF-8, bytes as is)."""
    if isinstance(payload, dict):
        body = json.dumps(payload).encode("utf-8")
    elif isinstance(payload, str):
        body = payload.encode("utf-8")
    else:
        body = payload
    return transport.HttpResponse(status=status, headers={"Content-Type": "application/json"}, body=body)


def _message(text, *, input_tokens=812, output_tokens=96, cache_write=0, cache_read=0, stop_reason="end_turn"):
    """A recorded fictional Messages API answer: an empty thinking block, then the JSON as text."""
    content = [{"type": "thinking", "thinking": "", "signature": "fictional-signature"}]
    if text is not None:
        content.append({"type": "text", "text": text})
    return {
        "id": "msg_fictional0001",
        "type": "message",
        "role": "assistant",
        "model": MODEL,
        "content": content,
        "stop_reason": stop_reason,
        "stop_sequence": None,
        "usage": {
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "cache_creation_input_tokens": cache_write,
            "cache_read_input_tokens": cache_read,
        },
    }


def _error_body(error_type, message, error_code=None):
    """A recorded fictional Anthropic error body that echoes the key, as a rejected-key body can."""
    error = {"type": error_type, "message": f"{message} Provided: {MASKED_ECHO}. {BODY_SENTINEL}. key={FAKE_KEY}"}
    if error_code is not None:
        error["details"] = {"error_code": error_code}
    return {"type": "error", "error": error, "request_id": "req_fictional0001"}


REJECTED_KEY = _error_body("authentication_error", "invalid x-api-key")
NO_PERMISSION = _error_body("permission_error", "Your API key does not have permission to use the specified resource.")
UNKNOWN_MODEL = _error_body("not_found_error", f"model: {MODEL}")
SPEND_CAP = _error_body(
    "rate_limit_error", "You have reached your API usage limits.", error_code="enforced_spend_limit_reached"
)
RATE_LIMITED = _error_body("rate_limit_error", "Number of request tokens has exceeded your per-minute rate limit.")
OWN_SPEND_LIMIT = {
    "type": "error",
    "error": {
        "type": "invalid_request_error",
        "message": f"You have reached your specified API usage limits. {BODY_SENTINEL} {FAKE_KEY}",
    },
}
BILLING = _error_body("billing_error", "There is an issue with your billing information.")
OVERLOADED = _error_body("overloaded_error", "Overloaded")
SERVER_ERROR = _error_body("api_error", "Internal server error")
UNSUPPORTED_FORMAT = _error_body("invalid_request_error", "output_config.format: not supported for this model.")


def _assert_error_text_is_clean(error):
    """CA-06: neither the key, the masked echo nor the response body reaches any error text."""
    texts = [str(error), repr(error), *(str(arg) for arg in error.args)]
    texts.append("".join(traceback.format_exception(error)))
    for text in texts:
        assert FAKE_KEY not in text
        assert MASKED_ECHO not in text
        assert BODY_SENTINEL not in text
    assert str(error).strip(), "RN-10: the error carries a clear, non-empty message"


def _sent(send, index=0):
    return json.loads(send.calls[index]["body"].decode("utf-8"))


def _strip_closing(schema):
    """The schema without the `additionalProperties: false` the adapter adds for structured outputs."""
    if isinstance(schema, dict):
        return {key: _strip_closing(value) for key, value in schema.items() if key != "additionalProperties"}
    if isinstance(schema, list):
        return [_strip_closing(item) for item in schema]
    return schema


# --- Protocol and success -----------------------------------------------------


def test_rn07_the_anthropic_adapter_implements_the_text_adapter_protocol():
    """RN-07: the Anthropic adapter offers the same protocol as every text provider."""
    assert isinstance(_adapter(FakeSend()), TextAdapter)


def test_rn07_success_returns_the_parsed_json_and_the_reported_usage():
    """RN-07, RN-09: the data is the JSON of the text block, after the thinking block; the usage is read."""
    send = FakeSend(_http(200, _message(json.dumps(DRAFT), input_tokens=1234, output_tokens=87)))
    data, usage = _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == DRAFT
    assert usage == Usage(1234, 87)
    assert len(send.calls) == 1


def test_rn07_success_keeps_odd_characters_and_hybrid_symbols():
    """RN-07, RN-30: non-ASCII text, quotes and hybrid or Phyrexian symbols survive the round trip."""
    draft = dict(
        DRAFT, name="Sineira Goblin — “Ação” Æther", mana_cost="{2/W}{G/U}{R/P}", keywords=['Ímpeto "q"\n']
    )
    send = FakeSend(_http(200, _message(json.dumps(draft, ensure_ascii=False))))
    data, _ = _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == draft


def test_rn09_the_input_tokens_include_the_tokens_read_from_and_written_to_the_cache():
    """RN-09 (plan 9.2): Anthropic reports cached input apart; the usage counts all input and names the cached part."""
    answer = _message(json.dumps(DRAFT), input_tokens=310, output_tokens=420, cache_write=150, cache_read=1920)
    send = FakeSend(_http(200, answer))
    _, usage = _adapter(send, clock=FakeClock(10.0, 13.5)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert usage == Usage(2380, 420, seconds=3.5, cached_input_tokens=1920)


# --- Request shape, cache breakpoints and the key (CA-06) -----------------------


def test_rn07_the_request_posts_the_model_system_messages_and_structured_output_schema():
    """RN-07 (plan 9.2): one POST to the Messages API asking for JSON matching the closed schema."""
    send = FakeSend(_http(200, _message(json.dumps(DRAFT))))
    _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA, max_output_tokens=8000)
    call = send.calls[0]
    assert (call["method"], call["url"]) == ("POST", ENDPOINT)
    assert call["read_timeout"] == transport.TEXT_READ_TIMEOUT
    assert call["connect_timeout"] == transport.CONNECT_TIMEOUT
    sent = _sent(send)
    assert sent["model"] == MODEL
    assert sent["max_tokens"] == 8000
    assert [block["text"] for block in sent["system"]] == [SYSTEM]
    assert [message["role"] for message in sent["messages"]] == ["user"]
    assert sent["messages"][0]["content"][0]["text"] == IDEA
    output_format = sent["output_config"]["format"]
    assert output_format["type"] == "json_schema"
    assert _strip_closing(output_format["schema"]) == SCHEMA
    assert "temperature" not in sent and "tools" not in sent


def test_rn10_a_nested_schema_is_closed_and_fully_required_at_every_level():
    """RN-10 (plan 9.2): structured outputs need every object closed; the answer is checked against
    the caller's own schema, which is not modified."""
    schema = copy.deepcopy(NESTED_SCHEMA)
    send = FakeSend(_http(200, _message(json.dumps(NESTED_DRAFT))))
    data, _ = _adapter(send).complete_json(SYSTEM, MESSAGES, schema)
    assert data == NESTED_DRAFT
    assert schema == NESTED_SCHEMA
    sent = _sent(send)["output_config"]["format"]["schema"]
    face = sent["properties"]["faces"]["items"]
    for obj in (sent, face, face["properties"]["stats"]):
        assert obj["additionalProperties"] is False
        assert sorted(obj["required"]) == sorted(obj["properties"])


def test_plan_9_2_the_system_prompt_and_the_end_of_the_candidates_are_cache_breakpoints():
    """Plan 9.2: the system prompt and the first user message, which ends with the candidates and opens
    the revision too, are cache breakpoints; later turns go as sent and the caller's list is unchanged."""
    first = "<idea>Bells</idea>\n<candidates>\nc1 | legal | Fictional Bell Ringer\n</candidates>"
    messages = [
        {"role": "user", "content": first},
        {"role": "assistant", "content": json.dumps(DRAFT)},
        {"role": "user", "content": "Fix: the mana value does not match the cost."},
    ]
    original = copy.deepcopy(messages)
    send = FakeSend(_http(200, _message(json.dumps(DRAFT))))
    _adapter(send).complete_json(SYSTEM, messages, SCHEMA)
    sent = _sent(send)
    assert sent["system"] == [{"type": "text", "text": SYSTEM, "cache_control": {"type": "ephemeral"}}]
    assert sent["messages"][0] == {
        "role": "user",
        "content": [{"type": "text", "text": first, "cache_control": {"type": "ephemeral"}}],
    }
    assert sent["messages"][1:] == original[1:]
    assert "cache_control" not in json.dumps(sent["messages"][1:])
    assert messages == original


def test_ca06_the_key_travels_only_in_the_x_api_key_header():
    """CA-06 (plan 9.2): the key is sent as the x-api-key header, never in the URL, the body or another header."""
    send = FakeSend(_http(200, _message(json.dumps(DRAFT))))
    _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    call = send.calls[0]
    headers = {name.lower(): value for name, value in call["headers"].items()}
    assert headers["x-api-key"] == FAKE_KEY
    assert headers["anthropic-version"] == API_VERSION
    assert "application/json" in headers["content-type"]
    assert FAKE_KEY not in call["url"]
    assert FAKE_KEY not in call["body"].decode("utf-8")
    assert all(FAKE_KEY not in value for name, value in headers.items() if name != "x-api-key")


def test_ca06_the_adapter_repr_does_not_show_the_key():
    """CA-06: printing the adapter (in a log or a traceback) never shows the key."""
    adapter = _adapter(FakeSend())
    assert FAKE_KEY not in repr(adapter)
    assert FAKE_KEY not in str(adapter)


# --- Effort hint and output limit (T177) ----------------------------------------


@pytest.mark.parametrize(
    ("model", "expected"),
    [
        ("claude-sonnet-5", "low"),
        ("claude-opus-5-5", "low"),
        ("claude-haiku-5-5", "low"),
        ("claude-sonnet-4-6", "low"),
        ("claude-opus-4-5-20251101", "low"),
        ("claude-mythos-preview", "low"),
        ("claude-haiku-4-5-20251001", None),
        ("claude-sonnet-4-5-20250929", None),
        ("claude-opus-4-1", None),
        ("claude-3-7-sonnet-latest", None),
    ],
)
def test_t177_rn10_the_low_hint_reaches_the_request_only_for_a_model_that_accepts_it(model, expected):
    """RN-10 (plan 9.2): `output_config.effort` is sent only to models that accept it; others get no such field."""
    send = FakeSend(_http(200, _message(json.dumps(DRAFT))))
    _adapter(send, model=model).complete_json(SYSTEM, MESSAGES, SCHEMA, effort=EFFORT_LOW)
    assert _sent(send)["output_config"].get("effort") == expected


def test_t177_the_default_hint_leaves_the_model_its_own_effort_and_a_limit_is_always_sent():
    """Plan 9.2: the default hint sends no effort; the Messages API requires max_tokens, so a call
    without a limit sends the adapter's own."""
    send = FakeSend(_http(200, _message(json.dumps(DRAFT))))
    _adapter(send, model="claude-opus-5-5").complete_json(SYSTEM, MESSAGES, SCHEMA, effort=EFFORT_DEFAULT)
    sent = _sent(send)
    assert "effort" not in sent["output_config"]
    assert sent["max_tokens"] == MAX_TOKENS_WHEN_UNSET


@pytest.mark.parametrize("stop_reason", ["max_tokens", "model_context_window_exceeded"])
def test_t177_rn10_reaching_the_output_limit_is_an_invalid_response_with_its_usage(stop_reason):
    """RN-10, RN-09 (plan 9.2): an answer cut at the limit is InvalidResponse, keeping the tokens it billed."""
    cut = '{"name": "Bellkeeper Goblin", "mana_co'
    answer = _message(cut, input_tokens=880, output_tokens=8000, stop_reason=stop_reason)
    send = FakeSend(_http(200, answer))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA, max_output_tokens=8000)
    assert caught.value.usage == Usage(880, 8000)


# --- Attempts and seconds (T177) -------------------------------------------------


def test_t177_rn09_a_read_timeout_is_not_sent_again():
    """RN-09, RN-10: the provider may have worked and billed, so a read timeout is one attempt, zero tokens."""
    send = FakeSend(transport.ReadTimeout(), _http(200, _message(json.dumps(DRAFT))))
    with pytest.raises(errors.ProviderUnavailable) as caught:
        _adapter(send, clock=FakeClock(0.0, 180.0)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert len(send.calls) == 1
    assert caught.value.usage.attempts() == (Usage(0, 0, seconds=180.0),)


def test_t177_rn09_a_success_after_an_overloaded_answer_reports_both_attempts():
    """RN-09, RN-10: a 529 overload is retried once; the failed attempt is reported first, with zero tokens."""
    send = FakeSend(_http(529, OVERLOADED), _http(200, _message(json.dumps(DRAFT))))
    data, usage = _adapter(send, clock=FakeClock(0.0, 1.0, 2.0, 6.0)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == DRAFT
    assert usage.attempts() == (Usage(0, 0, seconds=1.0), Usage(812, 96, seconds=4.0))


def test_t177_rn09_a_persistent_outage_reports_the_seconds_of_every_attempt():
    """RN-09, RN-10: an outage becomes ProviderUnavailable after one retry, with both attempts timed."""
    send = FakeSend(_http(500, SERVER_ERROR), _http(529, OVERLOADED))
    with pytest.raises(errors.ProviderUnavailable) as caught:
        _adapter(send, clock=FakeClock(0.0, 2.0, 3.0, 4.5)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.usage.attempts() == (Usage(0, 0, seconds=2.0), Usage(0, 0, seconds=1.5))
    _assert_error_text_is_clean(caught.value)


def test_t177_rn06_the_call_log_has_tokens_and_seconds_but_no_key_or_card_text(caplog):
    """RN-06, plan 9.2: cached tokens and seconds go to the log; the key and the texts never do."""
    answer = _message(json.dumps(DRAFT), input_tokens=300, output_tokens=388, cache_read=1920)
    send = FakeSend(_http(200, answer))
    with caplog.at_level("INFO", logger="providers.calls"):
        _adapter(send, clock=FakeClock(0.0, 2.25)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    text = "\n".join(record.getMessage() for record in caplog.records)
    assert "anthropic" in text and "1920 cached" in text and "2.25 s" in text
    for secret in (FAKE_KEY, IDEA, SYSTEM, DRAFT["name"]):
        assert secret not in text


# --- Provider rejections (CA-25, CA-76) ------------------------------------------


@pytest.mark.parametrize(("status", "payload"), [(401, REJECTED_KEY), (403, NO_PERMISSION)], ids=["401", "403"])
def test_ca25_a_rejected_key_raises_auth_error(status, payload):
    """CA-25, RN-08: a rejected key is stated as such, and the message never shows the key."""
    send = FakeSend(_http(status, payload))
    with pytest.raises(errors.AuthError) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert len(send.calls) == 1
    _assert_error_text_is_clean(caught.value)


def test_ca76_an_unknown_model_raises_model_not_found_naming_llm_model():
    """CA-76, RN-08: not_found_error for the model names the LLM_MODEL setting."""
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
    [(429, SPEND_CAP), (400, OWN_SPEND_LIMIT), (402, BILLING)],
    ids=["429-spend-cap", "400-own-spend-limit", "402-billing"],
)
def test_ca25_a_spend_limit_or_billing_problem_raises_quota_error(status, payload):
    """CA-25, RN-08: the tier spend cap, a spend limit the account set and a billing error are the usage limit."""
    send = FakeSend(_http(status, payload))
    with pytest.raises(errors.QuotaError) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert len(send.calls) == 1
    _assert_error_text_is_clean(caught.value)


@pytest.mark.parametrize("payload", [RATE_LIMITED, b"", b"<html>Too Many Requests</html>", '{"error": "x"}'])
def test_rn08_a_rate_limit_raises_provider_unavailable_rate_limited(payload):
    """RN-08 (plan 9.2): a 429 without the spend-cap code, even unreadable, is a rate limit, not the usage limit."""
    send = FakeSend(_http(429, payload))
    with pytest.raises(errors.ProviderUnavailable) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.code == "rate_limited"
    _assert_error_text_is_clean(caught.value)


def test_rn10_an_unmapped_400_answer_is_provider_rejected_naming_llm_model():
    """RN-10, RN-08 (T154): a 400 the adapter does not map (here a model without structured outputs) is
    `provider_rejected`, names LLM_MODEL, shows the fixed message and is not retried."""
    send = FakeSend(_http(400, UNSUPPORTED_FORMAT))
    with pytest.raises(errors.ProviderRejected) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.code == "provider_rejected"
    assert caught.value.setting == "LLM_MODEL"
    assert str(caught.value) == errors.MESSAGES["provider_rejected"]
    assert len(send.calls) == 1
    _assert_error_text_is_clean(caught.value)


# --- Invalid answers carry the usage (RN-10, RN-09) ------------------------------


@pytest.mark.parametrize(
    "text",
    ["", "not json at all", '{"name": "Bellkeeper Goblin", "mana_cost": ', f"Here: {BODY_SENTINEL} {FAKE_KEY}"],
    ids=["empty", "prose", "truncated", "echoes-key"],
)
def test_rn10_text_that_is_not_json_raises_invalid_response_with_its_usage(text):
    """RN-10, RN-09: unparseable text is an invalid response carrying the reported usage."""
    send = FakeSend(_http(200, _message(text, input_tokens=700, output_tokens=12)))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.usage == Usage(700, 12)
    _assert_error_text_is_clean(caught.value)


@pytest.mark.parametrize(
    "data",
    [
        [],
        {key: value for key, value in DRAFT.items() if key != "mana_value"},
        dict(DRAFT, mana_value="2"),
        dict(DRAFT, rarity="Legendary"),
        dict(DRAFT, keywords=["Haste", 7]),
        dict(NESTED_DRAFT),
    ],
    ids=["array", "missing-property", "integer-as-string", "outside-enum", "wrong-item-type", "other-schema"],
)
def test_rn10_json_that_does_not_match_the_schema_raises_invalid_response_with_its_usage(data):
    """RN-10 (plan 9.2): the JSON is checked against the schema before use; a mismatch carries the usage."""
    send = FakeSend(_http(200, _message(json.dumps(data), input_tokens=950, output_tokens=40)))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.usage == Usage(950, 40)
    _assert_error_text_is_clean(caught.value)


def _with_content(value):
    answer = _message(json.dumps(DRAFT), input_tokens=300, output_tokens=0)
    answer["content"] = value
    return answer


@pytest.mark.parametrize(
    "answer",
    [
        _with_content(None),
        _with_content([]),
        _with_content("not a list"),
        _with_content([{"type": "thinking", "thinking": "", "signature": "fictional"}]),
        _with_content([{"type": "text", "text": 42}]),
    ],
    ids=["null-content", "empty-content", "string-content", "only-thinking", "numeric-text"],
)
def test_rn10_an_answer_without_a_text_block_raises_invalid_response_with_its_usage(answer):
    """RN-10, RN-09: an answer without readable text is invalid and still carries the reported usage."""
    send = FakeSend(_http(200, answer))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.usage == Usage(300, 0)


@pytest.mark.parametrize(
    "payload", [b"", b"<html>gateway</html>", b"\xff\xfe\x00", "[]"], ids=["empty", "html", "not-utf8", "array"]
)
def test_rn10_a_success_status_with_an_unreadable_body_raises_invalid_response(payload):
    """RN-10 edge: a 200 whose body is not a JSON object is invalid; no usage was reported, so it is zero."""
    send = FakeSend(_http(200, payload))
    with pytest.raises(errors.InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.usage == Usage(0, 0)


@pytest.mark.parametrize(
    "usage",
    [
        None,
        "lots",
        {},
        {"input_tokens": "12", "output_tokens": 3},
        {"input_tokens": -5, "cache_read_input_tokens": True},
    ],
    ids=["null", "string", "empty", "string-count", "negative-and-boolean"],
)
def test_rn09_an_unreadable_usage_never_breaks_a_valid_answer(usage):
    """RN-09 edge: a valid answer with an unreadable usage still returns the data, with non-negative integer tokens."""
    answer = _message(json.dumps(DRAFT))
    answer["usage"] = usage
    data, reported = _adapter(FakeSend(_http(200, answer))).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == DRAFT
    for count in (reported.input_tokens, reported.output_tokens, reported.cached_input_tokens):
        assert isinstance(count, int) and not isinstance(count, bool) and count >= 0


def test_rn10_a_refusal_raises_content_refused_with_its_usage():
    """RN-10, RN-09: stop_reason refusal is ContentRefused, carrying the billed usage, and its text never
    repeats the provider's words."""
    answer = _message(f"I can't help with that. {BODY_SENTINEL} {FAKE_KEY}", input_tokens=640, output_tokens=18)
    answer["stop_reason"] = "refusal"
    send = FakeSend(_http(200, answer))
    with pytest.raises(errors.ContentRefused) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.usage == Usage(640, 18)
    _assert_error_text_is_clean(caught.value)


# --- The key never reaches an error (CA-06) -----------------------------------------


@pytest.mark.parametrize(
    "outcomes",
    [
        [(401, REJECTED_KEY)],
        [(403, NO_PERMISSION)],
        [(404, UNKNOWN_MODEL)],
        [(429, SPEND_CAP)],
        [(429, RATE_LIMITED)],
        [(400, OWN_SPEND_LIMIT)],
        [(400, UNSUPPORTED_FORMAT)],
        [(500, SERVER_ERROR), (529, OVERLOADED)],
        [(200, _message(f"{BODY_SENTINEL} {FAKE_KEY}"))],
        [(200, _message(json.dumps({"name": f"{BODY_SENTINEL} {FAKE_KEY}"})))],
        [(200, f"{BODY_SENTINEL} {FAKE_KEY} {MASKED_ECHO}")],
    ],
    ids=[
        "401",
        "403",
        "404",
        "429-spend-cap",
        "429-rate",
        "400-spend-limit",
        "400",
        "5xx",
        "content-echo",
        "schema-mismatch-echo",
        "raw-body-echo",
    ],
)
def test_ca06_no_error_text_contains_the_key_or_the_response_body(outcomes):
    """CA-06, RN-06: whatever the provider answers, the error raised never contains the key,
    the masked echo or the provider's response body."""
    send = FakeSend(*(_http(status, payload) for status, payload in outcomes))
    with pytest.raises(errors.ProviderError) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA)
    _assert_error_text_is_clean(caught.value)
