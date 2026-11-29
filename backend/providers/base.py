"""Text adapter protocol and the usage value every provider call reports.

Details: specs/plan.md, section 9.2.
"""

from dataclasses import dataclass, replace
from typing import Any, Protocol, runtime_checkable

# Reasoning effort hints of a text call (plan section 9.2); each adapter maps them to its provider.
EFFORT_LOW = "low"
EFFORT_DEFAULT = "default"
EFFORTS = (EFFORT_LOW, EFFORT_DEFAULT)


@dataclass(frozen=True)
class Usage:
    """What one attempt sent to a provider reported and took (see spec RN-09).

    `seconds` runs from sending the request to the end of the answer or the
    failure. Cached input and reasoning tokens are 0 when not reported.
    `earlier_attempts` are the failed attempts of the same call sent before
    this one, each with zero tokens and its own seconds.
    """

    input_tokens: int
    output_tokens: int
    seconds: float = 0.0
    cached_input_tokens: int = 0
    reasoning_tokens: int = 0
    earlier_attempts: tuple["Usage", ...] = ()

    def attempts(self) -> tuple["Usage", ...]:
        """Every attempt of the call in the order sent, this one last; one usage record each."""
        return (*self.earlier_attempts, replace(self, earlier_attempts=()))


@runtime_checkable
class TextAdapter(Protocol):
    """A text provider that answers with JSON matching a schema."""

    def complete_json(
        self,
        system: str,
        messages: list[dict[str, str]],
        schema: dict[str, Any],
        *,
        effort: str = EFFORT_DEFAULT,
        max_output_tokens: int | None = None,
    ) -> tuple[Any, Usage]:
        """Return the parsed JSON response, already checked against `schema`, and its usage.

        `effort` is one of EFFORTS; reaching `max_output_tokens` raises InvalidResponse.
        """
        ...
