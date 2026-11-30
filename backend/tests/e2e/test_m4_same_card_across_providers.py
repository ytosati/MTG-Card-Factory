"""Milestone 4 end-to-end flow: the same card through each text provider (task T118).

Spec: RN-07, CA-14. The Milestone 3 flow (`POST /api/generations`, `GET /api/jobs/{id}`,
`GET /api/cards/{id}`) runs with LLM_PROVIDER set to each provider, the real adapter built by the
real factory and a fake transport in place of the network. The fake answers the design call and the
draft call with the same scripted design and card, each wrapped in that provider's response shape.
"""

import ast
import json
from pathlib import Path

import pytest

from providers import factory, transport
from providers.anthropic_text import AnthropicTextAdapter
from providers.google_text import GoogleTextAdapter
from providers.openai_text import OpenAITextAdapter
from tests.config_files import full_text_settings
from tests.generation_api_helpers import (
    CARD_VERSION_KEY,
    GENERATIONS_URL,
    GREEN_WHITE_REQUEST,
    card_answer,
    card_path,
    cite,
    design_answer,
    result_card_id,
    seed_catalog,
)

pytestmark = pytest.mark.django_db(transaction=True)

# Provider -> (fictional model, adapter class the factory must build, host of its endpoint).
PROVIDERS = {
    "openai": ("fake-openai-model", OpenAITextAdapter, "api.openai.com"),
    "anthropic": ("claude-fake-model", AnthropicTextAdapter, "api.anthropic.com"),
    "google": ("gemini-fake-model", GoogleTextAdapter, "generativelanguage.googleapis.com"),
}

# Fields of the saved card that depend on the run, not on the card.
RUN_FIELDS = {"id", "created_at", "updated_at", "seconds"}


def _openai(text):
    return {
        "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": text}}],
        "usage": {"prompt_tokens": 900, "completion_tokens": 150},
    }


def _anthropic(text):
    return {
        "type": "message",
        "role": "assistant",
        "content": [{"type": "text", "text": text}],
        "stop_reason": "end_turn",
        "usage": {"input_tokens": 900, "output_tokens": 150},
    }


def _google(text):
    return {
        "candidates": [{"content": {"role": "model", "parts": [{"text": text}]}, "finishReason": "STOP"}],
        "usageMetadata": {"promptTokenCount": 900, "candidatesTokenCount": 150},
    }


WRAPPERS = {"openai": _openai, "anthropic": _anthropic, "google": _google}


class FakeTransport:
    """The `send` of the transport: answers each call in order with the scripted answers in a provider's shape."""

    def __init__(self, provider, answers):
        self.provider = provider
        self.answers = list(answers)
        self.urls = []

    def __call__(self, method, url, headers, body, *, connect_timeout, read_timeout):
        self.urls.append(url)
        assert self.answers, "More provider calls than scripted."
        text = json.dumps(self.answers.pop(0))
        payload = json.dumps(WRAPPERS[self.provider](text)).encode("utf-8")
        return transport.HttpResponse(status=200, headers={"content-type": "application/json"}, body=payload)


@pytest.fixture
def rows(app):
    job = app.start_build()
    ended, _ = app.follow_job(job["id"])
    assert ended["status"] == "done", ended
    return seed_catalog()


def _generate(app, monkeypatch, rows, provider):
    """Run the M3 flow with `provider`; returns (card body, adapter classes built, the fake transport)."""
    model = PROVIDERS[provider][0]
    app.api.configure(full_text_settings(provider=provider, model=model))
    fake = FakeTransport(provider, [design_answer(), card_answer(rows, comparables=[cite(rows["lanternroot"])])])
    monkeypatch.setattr(transport, "_send", fake)
    built = []
    real_text_adapter = factory.text_adapter

    def recording(fast=False):
        result = real_text_adapter(fast=fast)
        built.append(type(result.adapter))
        return result

    monkeypatch.setattr(factory, "text_adapter", recording)

    response = app.api.request("POST", GENERATIONS_URL, data=GREEN_WHITE_REQUEST, **app.origin)
    assert response.status_code == 202, response.content[:500]
    ended, _ = app.follow_job(response.json()["id"])
    assert (ended["status"], ended["error"]) == ("done", None), ended
    card = app.json(card_path(result_card_id(ended["result"])))
    assert not fake.answers, "The design and draft calls were not both made."
    return card, built, fake


@pytest.mark.parametrize("provider", list(PROVIDERS))
def test_m4_rn07_the_card_is_saved_through_each_providers_real_adapter(app, monkeypatch, rows, provider):
    """RN-07, CA-14: with each provider set, the factory's real adapter reads that provider's response
    shape and the card is saved approved; the status reports the provider as the text provider."""
    adapter_class, host = PROVIDERS[provider][1:]

    card, built, fake = _generate(app, monkeypatch, rows, provider)

    assert set(built) == {adapter_class}
    assert len(fake.urls) == 2 and all(host in url for url in fake.urls)
    version = card[CARD_VERSION_KEY]
    assert (version["status"], version["validation"]["causes"]) == ("approved", [])
    assert version["name"] == "Vellwood Lanternkeeper"
    assert app.status()["text_provider"] == provider


def test_m4_ca14_the_same_scripted_card_gives_the_same_saved_card_and_validation_for_every_provider(
    app, monkeypatch, rows
):
    """CA-14, RN-07: the saved card fields and the validation result do not depend on the provider."""
    saved = {}
    for provider in PROVIDERS:
        card, _, _ = _generate(app, monkeypatch, rows, provider)
        assert {record["provider"] for record in card["usage"]["text"]} == {provider}
        saved[provider] = {
            "card": {k: v for k, v in card.items() if k not in RUN_FIELDS | {CARD_VERSION_KEY, "usage"}},
            "version": {k: v for k, v in card[CARD_VERSION_KEY].items() if k not in RUN_FIELDS},
        }

    assert saved["anthropic"] == saved["openai"]
    assert saved["google"] == saved["openai"]


BACKEND = Path(__file__).resolve().parents[2]
ADAPTER_NAMES = {cls.__name__ for _, cls, _ in PROVIDERS.values()} | {"_TEXT_ADAPTERS"}
ADAPTER_MODULES = {"providers.openai_text", "providers.anthropic_text", "providers.google_text"}
SKIPPED_TOP_FOLDERS = {"tests", "providers", "release", "build", ".venv", "venv"}


def _application_modules():
    for path in sorted(BACKEND.rglob("*.py")):
        relative = path.relative_to(BACKEND)
        if relative.parts[0] in SKIPPED_TOP_FOLDERS or "migrations" in relative.parts:
            continue
        yield relative, path


def test_m4_rn07_only_the_factory_maps_the_provider_value_to_an_adapter():
    """RN-07: no application module outside providers/ names an adapter class, the adapter table or
    an adapter module; the factory holds the table with exactly the supported providers."""
    found = []
    for relative, path in _application_modules():
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            names = set()
            if isinstance(node, ast.Name):
                names.add(node.id)
            elif isinstance(node, ast.Attribute):
                names.add(node.attr)
            elif isinstance(node, ast.ImportFrom):
                names.update(alias.name for alias in node.names)
                if node.module in ADAPTER_MODULES:
                    found.append((str(relative), node.module))
            elif isinstance(node, ast.Import):
                found.extend((str(relative), a.name) for a in node.names if a.name in ADAPTER_MODULES)
            found.extend((str(relative), name) for name in names & ADAPTER_NAMES)
    assert not found, found
    assert set(factory._TEXT_ADAPTERS) == set(PROVIDERS)
