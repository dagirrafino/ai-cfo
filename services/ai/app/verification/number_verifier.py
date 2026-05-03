"""Number verifier — extracts numeric tokens from text, confirms each appears in tool results.

Phase 0 stub. The Phase 2 implementation must:
1. Extract every numeric token (currency, percent, plain number, duration)
2. For each, check whether it appears within tolerance in the collected tool
   results
3. Return ok=False with a list of ungrounded numbers if any fail
4. Caller regenerates with stricter prompt or shows safe fallback

See PRD §6.3.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class VerificationResult:
    ok: bool
    issues: list[str] = field(default_factory=list)


def verify_numbers_in_response(
    text: str, tool_results: list[dict[str, Any]], tolerance: float = 0.01
) -> VerificationResult:
    """Phase 0 stub: returns ok=True. Replace in Phase 2."""

    _ = (text, tool_results, tolerance)
    return VerificationResult(ok=True, issues=[])
