"""Provider calls: effort per step, read timeout, seconds and usage details (task T177, spec RN-09, RN-10).

Details: specs/plan.md, section 9.2 ("Cost and latency of text calls"). Every
answer, key and card here is fictional and written by hand; nothing reaches
the network.
"""

import json
import socket
from types import SimpleNamespace

import pytest

from providers import transport
from providers.base import EFFORT_DEFAULT, EFFORT_LOW, Usage
from providers.errors import InvalidResponse, ProviderUnavailable
from providers.openai_text import OpenAITextAdapter

FAKE_KEY = "sk-proj-fakeCallDetailsKey0000Zm9yVGVzdHNPbmx5Rr4"
IDEA = "A goblin who rings the bells of the forge."
SYSTEM = "You design custom Commander cards. Answer only with JSON."
MESSAGES = [{"role": "user", "content": IDEA}]
SCHEMA = {"type": "object", "properties": {"name": {"type": "string"}}, "required": ["name"]}
ANSWER = {"name": "Bellkeeper Goblin"}


class FakeSend:
    """Scripted stand-in for the standard-library sender; records every request body."""

    def __init__(self, *outcomes):
        self.outcomes = list(outcomes)
        self.bodies = []

    def __call__(self, method, url, headers, body, *, connect_timeout, read_timeout):
        self.bodies.append(json.loads(body))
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


def _completion(usage=None, content=ANSWER, finish_reason="stop"):
    body = {
        "choices": [
            {
                "message": {"role": "assistant", "content": json.dumps(content), "refusal": None},
                "finish_reason": finish_reason,
            }
        ],
        "usage": usage if usage is not None else {"prompt_tokens": 812, "completion_tokens": 96},
    }
    return transport.HttpResponse(status=200, headers={}, body=json.dumps(body).encode("utf-8"))


def _adapter(send, model="gpt-5-mini", clock=None):
    return OpenAITextAdapter(api_key=FAKE_KEY, model=model, send=send, clock=clock or FakeClock(*[0.0] * 8))


# --- Effort hint and output limit reach the OpenAI request --------------------


@pytest.mark.parametrize(
    ("model", "expected"),
    [("gpt-5-mini", "low"), ("o4-mini", "low"), ("gpt-6.2-astra", "low"), ("gpt-4.1", None), ("gpt-5-chat-latest", None),
     ("o1-mini", None), ("o1-preview-2024-09-12", None), ("o1", "low")],
)
def test_t177_rn10_the_low_hint_reaches_the_request_only_for_a_model_that_accepts_it(model, expected):
    """RN-10 (plan 9.2): `reasoning_effort` is sent only to reasoning models; others get no such field."""
    send = FakeSend(_completion())
    _adapter(send, model=model).complete_json(SYSTEM, MESSAGES, SCHEMA, effort=EFFORT_LOW)
    assert send.bodies[0].get("reasoning_effort") == expected


def test_t177_the_default_hint_leaves_the_model_its_own_effort_and_the_limit_is_sent():
    """Plan 9.2: the default hint sends no effort field; the output limit goes as max_completion_tokens."""
    send = FakeSend(_completion())
    _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA, effort=EFFORT_DEFAULT, max_output_tokens=16_000)
    body = send.bodies[0]
    assert "reasoning_effort" not in body
    assert body["max_completion_tokens"] == 16_000
    assert "max_tokens" not in body


def test_t177_reaching_the_output_limit_is_an_invalid_response_with_its_usage():
    """Plan 9.2: an answer cut at the output limit is InvalidResponse, keeping the tokens it billed."""
    send = FakeSend(_completion({"prompt_tokens": 900, "completion_tokens": 8000}, finish_reason="length"))
    with pytest.raises(InvalidResponse) as caught:
        _adapter(send).complete_json(SYSTEM, MESSAGES, SCHEMA, max_output_tokens=8000)
    assert (caught.value.usage.input_tokens, caught.value.usage.output_tokens) == (900, 8000)


# --- Attempts: a read timeout is not retried, a refused connection is ---------


def _request(send, clock):
    return transport.request(
        "POST",
        "https://api.provider.invalid/v1/fictional",
        headers={"Authorization": f"Bearer {FAKE_KEY}"},
        body=b"{}",
        read_timeout=transport.TEXT_READ_TIMEOUT,
        model_setting="LLM_MODEL",
        is_quota_error=lambda response: False,
        send=send,
        clock=clock,
    )


def test_t177_rn09_a_read_timeout_is_one_attempt_recorded_with_zero_tokens():
    """RN-09, RN-10: the provider may have worked and billed, so a read timeout is not sent again."""
    send = FakeSend(transport.ReadTimeout(), transport.HttpResponse(200, {}, b"{}"))
    with pytest.raises(ProviderUnavailable) as caught:
        _request(send, FakeClock(0.0, 180.0))
    assert len(send.bodies) == 1
    assert caught.value.usage.attempts() == (Usage(0, 0, seconds=180.0),)
    assert FAKE_KEY not in str(caught.value)


def test_t177_rn09_a_refused_connection_is_sent_twice_and_both_attempts_are_reported():
    """RN-09, RN-10: a connection refused before the request went out is retried once; each attempt counts."""
    send = FakeSend(ConnectionRefusedError("refused"), ConnectionRefusedError("refused"))
    with pytest.raises(ProviderUnavailable) as caught:
        _request(send, FakeClock(0.0, 0.5, 1.0, 1.25))
    assert len(send.bodies) == 2
    assert caught.value.usage.attempts() == (Usage(0, 0, seconds=0.5), Usage(0, 0, seconds=0.25))


def test_t177_the_standard_sender_turns_a_timeout_after_sending_into_a_read_timeout(monkeypatch):
    """Plan 9.2: a timeout while waiting for the answer is a read timeout, so it is not retried."""
    connections = []

    class SilentSocket:
        def settimeout(self, value):
            pass

        def setsockopt(self, *args):
            pass

        def sendall(self, data):
            pass

        def makefile(self, *args, **kwargs):
            raise TimeoutError("timed out")

        def close(self):
            pass

    def create_connection(address, timeout=None, *args, **kwargs):
        connections.append(address)
        return SilentSocket()

    for name in ("HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setattr(socket, "create_connection", create_connection)
    monkeypatch.setattr(transport.ssl.SSLContext, "wrap_socket", lambda self, sock, *args, **kwargs: sock)
    with pytest.raises(ProviderUnavailable):
        _request(None, None)
    assert len(connections) == 1


# --- Seconds and usage details --------------------------------------------------


def test_t177_rn09_a_successful_call_reports_its_seconds_and_the_cached_and_reasoning_tokens():
    """RN-09: Usage carries the seconds of the call and the cached and reasoning tokens when reported."""
    usage = {
        "prompt_tokens": 2405,
        "completion_tokens": 1388,
        "prompt_tokens_details": {"cached_tokens": 1920},
        "completion_tokens_details": {"reasoning_tokens": 1000},
    }
    send = FakeSend(_completion(usage))
    data, reported = _adapter(send, clock=FakeClock(10.0, 13.5)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert data == ANSWER
    assert reported == Usage(2405, 1388, seconds=3.5, cached_input_tokens=1920, reasoning_tokens=1000)


def test_t177_rn09_a_failed_call_reports_the_seconds_of_every_attempt():
    """RN-09: a call that fails after a repeated attempt reports both attempts with their seconds."""
    failure = transport.HttpResponse(status=503, headers={}, body=b"")
    send = FakeSend(failure, failure)
    with pytest.raises(ProviderUnavailable) as caught:
        _adapter(send, clock=FakeClock(0.0, 2.0, 3.0, 4.5)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert caught.value.usage.attempts() == (Usage(0, 0, seconds=2.0), Usage(0, 0, seconds=1.5))


def test_t177_rn09_a_success_after_a_repeated_attempt_reports_the_failed_attempt_first():
    """RN-09: the answered attempt's usage lists the attempt sent before it, with zero tokens."""
    send = FakeSend(transport.HttpResponse(status=502, headers={}, body=b""), _completion())
    _, usage = _adapter(send, clock=FakeClock(0.0, 1.0, 2.0, 6.0)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    assert usage.attempts() == (Usage(0, 0, seconds=1.0), Usage(812, 96, seconds=4.0))


def test_t177_rn06_the_call_log_has_tokens_and_seconds_but_no_key_or_card_text(caplog):
    """RN-06, plan 9.2: cached and reasoning tokens go to the log; the key and the texts never do."""
    usage = {
        "prompt_tokens": 2405,
        "completion_tokens": 388,
        "prompt_tokens_details": {"cached_tokens": 1920},
        "completion_tokens_details": {"reasoning_tokens": 256},
    }
    send = FakeSend(_completion(usage))
    with caplog.at_level("INFO", logger="providers.calls"):
        _adapter(send, clock=FakeClock(0.0, 2.25)).complete_json(SYSTEM, MESSAGES, SCHEMA)
    text = "\n".join(record.getMessage() for record in caplog.records)
    assert "1920 cached" in text and "256 reasoning" in text and "2.25 s" in text
    for secret in (FAKE_KEY, IDEA, SYSTEM, ANSWER["name"]):
        assert secret not in text


# --- The fake and the generation steps ---------------------------------------


def test_t177_the_fake_records_the_hint_and_the_limit_and_returns_the_scripted_seconds(fake_text_adapter):
    """The fake stays in step with the protocol: it records the call options and returns the usage as scripted."""
    fake_text_adapter.add_response(ANSWER, Usage(10, 5, seconds=1.5))
    _, usage = fake_text_adapter.complete_json(SYSTEM, MESSAGES, SCHEMA, effort=EFFORT_LOW, max_output_tokens=900)
    call = fake_text_adapter.calls[0]
    assert (call.effort, call.max_output_tokens) == (EFFORT_LOW, 900)
    assert usage.seconds == 1.5


def test_t177_design_and_revision_ask_for_low_effort_and_the_draft_for_the_default(fake_text_adapter):
    """Plan 9.2: the design intent and the revision ask for low effort, the draft for the default,
    each with its own output limit."""
    from generation import text
    from tests.generation_api_helpers import GREEN_WHITE_REQUEST, card_answer, design_answer

    rows = {
        "lanternroot": SimpleNamespace(oracle_id="c1a5e7f0-0000-4000-8000-000000000001", name="Lanternroot Shaman"),
        "glowmoss": SimpleNamespace(oracle_id="c1a5e7f0-0000-4000-8000-000000000002", name="Glowmoss Herder"),
    }
    candidates = [
        {
            "oracle_id": row.oracle_id,
            "name": row.name,
            "mana_cost": "{2}{G}",
            "type_line": "Creature — Elf Druid",
            "oracle_text": "Create a 1/1 green Elf Warrior creature token.",
            "counterexample": False,
        }
        for row in rows.values()
    ]
    fake_text_adapter.add_response(design_answer(), Usage(1, 1))
    comparables = [{"alias": "c1", "role": "token maker"}]
    fake_text_adapter.add_response(card_answer(rows, comparables), Usage(1, 1))
    fake_text_adapter.add_response(card_answer(rows, comparables), Usage(1, 1))

    data, usage = text.design_call(GREEN_WHITE_REQUEST, fake_text_adapter)
    design = text.DesignStep(data["design_intent"], data["search_plan"], candidates, usage)
    draft = text.draft_card(GREEN_WHITE_REQUEST, design, fake_text_adapter)
    text.revise_card(GREEN_WHITE_REQUEST, design, draft, ["A fictional cause."], fake_text_adapter)

    calls = [(call.effort, call.max_output_tokens) for call in fake_text_adapter.calls]
    assert calls == [
        (EFFORT_LOW, text.STEP_CALLS["design"]["max_output_tokens"]),
        (EFFORT_DEFAULT, text.STEP_CALLS["draft"]["max_output_tokens"]),
        (EFFORT_LOW, text.STEP_CALLS["revision"]["max_output_tokens"]),
    ]
    assert all(limit for _, limit in calls)
