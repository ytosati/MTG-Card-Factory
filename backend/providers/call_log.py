"""Application log lines for provider calls: one per attempt, tokens and seconds only.

Details: specs/plan.md, section 9.2 (cached and reasoning tokens go to the log
only). No prompt, answer or key is ever passed here.
"""

import logging

from providers.base import Usage

logger = logging.getLogger("providers.calls")

# Outcome logged for an attempt that failed and was sent again.
RETRIED = "retried"


def log_text_call(provider: str, model: str, usage: Usage | None, outcome: str) -> None:
    """Log each attempt of one text call; `outcome` is "ok" or the error code of the last attempt."""
    if usage is None:
        return
    attempts = usage.attempts()
    for number, attempt in enumerate(attempts, start=1):
        logger.info(
            "Text call to %s (%s), attempt %d of %d: %s, %.2f s, %d input tokens (%d cached), "
            "%d output tokens (%d reasoning).",
            provider,
            model,
            number,
            len(attempts),
            outcome if number == len(attempts) else RETRIED,
            attempt.seconds,
            attempt.input_tokens,
            attempt.cached_input_tokens,
            attempt.output_tokens,
            attempt.reasoning_tokens,
        )
