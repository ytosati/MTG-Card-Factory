"""Services that start API jobs composed from several apps.
Details: specs/plan.md, sections 6 (Jobs) and 7 (Concurrency).
"""

import time

# Modules, not functions, are imported where a test replaces the function.
from cards import services as card_services
from core import jobs
from core.config import get_config
from core.errors import CODE_AUTH, CODE_QUOTA, MappedError, database_busy_error
from core.models import Job
from generation import adjust, text
from providers import factory
from providers.base import EFFORT_LOW
from providers.errors import AuthError, ProviderError, message_for

RESULT_CARD = "card"
RESULT_REVISION_FAILURE = "revision_failure"


def start_generation(owner, request):
    """Check the text configuration, then submit the generation as a job (see spec RN-08, RN-50).

    `request` holds `idea`, `color_identity`, `power_level` and `generation_effort`. A text setting
    to fix raises MappedError with that setting before any provider call; a
    generation already running raises MappedError `generation_running`. Call it
    outside `transaction.atomic()` (see core.jobs.submit).
    """
    adapter = factory.text_adapter()
    if adapter.adapter is None:
        raise MappedError(adapter.code, adapter.message, adapter.setting)
    try:
        return jobs.submit(Job.Kind.GENERATE, lambda report: _run_generation(owner, request, report))
    except jobs.GenerationRunning as error:
        raise MappedError(error.code, error.message) from error


def start_adjustment(owner, card_id, kind, based_on):
    """Check the text configuration, then submit the quick adjustment as a job (see spec RN-24, RN-50).

    A text setting to fix raises MappedError with that setting before any provider call; a generation
    or adjustment already running raises MappedError `generation_running`. Call it outside
    `transaction.atomic()` (see core.jobs.submit). The card is checked by the job, which fails with `not_found`.
    """
    adapter = factory.text_adapter(fast=True)
    if adapter.adapter is None:
        raise MappedError(adapter.code, adapter.message, adapter.setting)
    try:
        return jobs.submit(Job.Kind.ADJUST, lambda report: _run_adjustment(owner, card_id, kind, based_on))
    except jobs.GenerationRunning as error:
        raise MappedError(error.code, error.message) from error


def _run_adjustment(owner, card_id, kind, based_on):
    """The job result `{card}`; a failure becomes the job's error envelope and saves no version."""
    card = _mapped(lambda: adjust.quick_adjust(owner, card_id, kind, based_on))
    return {RESULT_CARD: str(card.pk)}


def _mapped(call):
    """Run `call`, turning a provider error or a busy database into the job's MappedError."""
    try:
        return call()
    except ProviderError as error:
        # The fixed message of the code, never the provider's text (see spec RN-10).
        # A rejected key names the setting to fix (see spec RN-08).
        setting = "LLM_API_KEY" if isinstance(error, AuthError) else getattr(error, "setting", None)
        raise MappedError(error.code, message_for(error), setting) from error
    except Exception as error:
        busy = database_busy_error(error)
        if busy is None:
            raise
        raise busy from error


def _run_generation(owner, request, report=None):
    """The job result `{card, revision_failure}`; a provider failure becomes the job's error envelope."""
    outcome = _mapped(lambda: text.run_generation(owner, request, report))
    failure = outcome.revision_failure
    return {
        RESULT_CARD: str(outcome.card.pk),
        RESULT_REVISION_FAILURE: None if failure is None else {"code": failure.code, "message": failure.message},
    }


MODEL_SETTING = "LLM_MODEL"
FAST_MODEL_SETTING = "LLM_MODEL_FAST"
_PING_SCHEMA = {
    "type": "object",
    "properties": {"ok": {"type": "boolean"}},
    "required": ["ok"],
    "additionalProperties": False,
}
# Reasoning models spend output tokens on reasoning before the answer, even with low effort, so the
# limit leaves room for it; the answer itself is a few tokens.
_PING_MAX_OUTPUT_TOKENS = 2_000


def run_connection_test(owner):
    """Try the text key with one minimal call per text model and report each (see spec RN-08, RN-09).

    A text setting to fix raises MappedError with that setting before any provider call. The fast
    model is tried only when it is set and differs from the main one, and not after the main
    model's key was rejected or its usage limit reached (same key and account). Every attempt sent is recorded as usage with no card.
    """
    main = factory.text_adapter()
    if main.adapter is None:
        raise MappedError(main.code, main.message, main.setting)
    entries = [_try_model(owner, main, MODEL_SETTING)]
    config = get_config()
    # The same key and account serve the fast model, so a rejected key or the usage limit ends the test.
    account_failed = entries[0]["code"] in (CODE_AUTH, CODE_QUOTA)
    if config.llm_model_fast and config.llm_model_fast != config.llm_model and not account_failed:
        entries.append(_try_model(owner, factory.text_adapter(fast=True), FAST_MODEL_SETTING))
    return {"text": entries}


def _try_model(owner, result, setting):
    config = get_config()
    provider = result.provider or config.llm_provider
    model = result.model or (config.llm_model_fast if setting == FAST_MODEL_SETTING else config.llm_model)
    started = time.monotonic()
    error = None
    try:
        _, usage = result.adapter.complete_json(
            'Answer with the JSON object {"ok": true}.',
            [{"role": "user", "content": "ping"}],
            _PING_SCHEMA,
            effort=EFFORT_LOW,
            max_output_tokens=_PING_MAX_OUTPUT_TOKENS,
        )
        *failed, answered = usage.attempts()
        attempts = [(attempt, "failed") for attempt in failed] + [(answered, "ok")]
        seconds = usage.seconds
    except ProviderError as caught:
        error = caught
        attempts = [(attempt, "failed") for attempt in caught.usage.attempts()] if caught.usage is not None else []
        seconds = time.monotonic() - started
    for attempt, outcome in attempts:
        card_services.record_usage(
            owner,
            provider=provider,
            model=model,
            input_tokens=attempt.input_tokens,
            output_tokens=attempt.output_tokens,
            seconds=attempt.seconds,
            outcome=outcome,
        )
    return {
        "setting": setting,
        "model": model,
        "ok": error is None,
        "code": None if error is None else error.code,
        "message": None if error is None else message_for(error),
        "setting_to_fix": None if error is None else _setting_to_fix(error, setting),
        "seconds": round(seconds, 1),
    }


def _setting_to_fix(error, setting):
    """The setting the person should change for this failure, or None (see spec RN-08)."""
    if isinstance(error, AuthError):
        return "LLM_API_KEY"
    # The adapter already names the setting of the model it was built for.
    return getattr(error, "setting", None)
