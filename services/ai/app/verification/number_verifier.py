"""Number verifier — Phase 2 implementation.

Every numeric token in the LLM response must be traceable to a tool result.
If a number cannot be matched within tolerance, it is flagged as potentially
hallucinated. The caller may choose to regenerate or surface the issue to the user.

See PRD §2.3 and §6.3.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any


@dataclass
class VerificationResult:
    ok: bool
    issues: list[str] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Number extraction (from LLM text)
# ---------------------------------------------------------------------------

# Matches currency, plain numbers, percentages. Examples:
#   $45,231  |  45231.00  |  8.3  |  42%  |  1.2M  |  $1.2K
_NUMBER_RE = re.compile(
    r"\$?\s*"                          # optional currency symbol
    r"(\d{1,3}(?:,\d{3})*|\d+)"       # integer part
    r"(?:\.\d+)?"                      # optional decimal
    r"\s*(?:[KkMmBb%](?!\w))?"         # optional multiplier suffix
)


def _normalize_text_number(raw: str) -> float | None:
    """Strip formatting from a text number token and return float or None."""
    s = raw.strip().lstrip("$").replace(",", "").replace(" ", "")
    if not s:
        return None

    multipliers = {"k": 1e3, "K": 1e3, "m": 1e6, "M": 1e6, "b": 1e9, "B": 1e9}
    if s and s[-1] in multipliers:
        try:
            return float(s[:-1]) * multipliers[s[-1]]
        except ValueError:
            return None

    if s.endswith("%"):
        try:
            return float(s[:-1]) / 100.0
        except ValueError:
            return None

    try:
        return float(s)
    except ValueError:
        return None


def extract_numbers_from_text(text: str) -> list[float]:
    """Return all numeric values found in *text*, deduplicated."""
    seen: set[float] = set()
    result: list[float] = []
    for match in _NUMBER_RE.finditer(text):
        val = _normalize_text_number(match.group(0))
        if val is not None and val not in seen:
            seen.add(val)
            result.append(val)
    return result


# ---------------------------------------------------------------------------
# Number extraction (from tool results JSON)
# ---------------------------------------------------------------------------

def _collect_tool_numbers(obj: Any, out: set[float]) -> None:
    """Recursively walk a JSON-like object and collect all numeric values."""
    if isinstance(obj, bool):
        return
    if isinstance(obj, (int, float)):
        out.add(float(obj))
    elif isinstance(obj, Decimal):
        out.add(float(obj))
    elif isinstance(obj, str):
        try:
            out.add(float(obj))
        except ValueError:
            pass
    elif isinstance(obj, dict):
        for v in obj.values():
            _collect_tool_numbers(v, out)
    elif isinstance(obj, list):
        for item in obj:
            _collect_tool_numbers(item, out)


def extract_numbers_from_tool_results(tool_results: list[dict[str, Any]]) -> set[float]:
    """Return all numeric values present in tool results."""
    numbers: set[float] = set()
    for result in tool_results:
        _collect_tool_numbers(result, numbers)
    return numbers


# ---------------------------------------------------------------------------
# Verification
# ---------------------------------------------------------------------------

def _is_grounded(value: float, tool_numbers: set[float], tolerance: float) -> bool:
    """Return True if *value* is within *tolerance* (relative) of any tool number."""
    # Skip trivially small numbers (0, 1, 2, 10, 100, etc.) — these appear
    # everywhere and aren't diagnostic
    if abs(value) < 3:
        return True

    for tool_val in tool_numbers:
        if tool_val == 0:
            if abs(value) < 0.01:
                return True
        else:
            if abs(value - tool_val) / abs(tool_val) <= tolerance:
                return True
            # Also check percentage representation (e.g. 42% ↔ 0.42)
            if abs(value - tool_val * 100) / max(abs(tool_val * 100), 1) <= tolerance:
                return True
            if abs(value * 100 - tool_val) / max(abs(tool_val), 1) <= tolerance:
                return True
    return False


def verify_numbers_in_response(
    text: str,
    tool_results: list[dict[str, Any]],
    tolerance: float = 0.02,
) -> VerificationResult:
    """Check that every significant number in *text* appears in *tool_results*.

    Parameters
    ----------
    text:
        The LLM-generated response text to verify.
    tool_results:
        List of tool result dicts (JSON-serialisable form of ToolResultBase).
    tolerance:
        Maximum relative difference to consider two numbers the same (2% default).

    Returns
    -------
    VerificationResult with ok=True if all numbers are grounded.
    """
    if not tool_results:
        # No tools were called — can't verify anything. Trust the model for now.
        return VerificationResult(ok=True, issues=["No tool results to verify against."])

    text_numbers = extract_numbers_from_text(text)
    tool_numbers = extract_numbers_from_tool_results(tool_results)

    issues: list[str] = []
    for val in text_numbers:
        if not _is_grounded(val, tool_numbers, tolerance):
            issues.append(
                f"Number {val!r} in response could not be traced to any tool result."
            )

    return VerificationResult(ok=len(issues) == 0, issues=issues)
