"""Unit tests for the number verifier: pure Python, no network required."""

from __future__ import annotations

from app.verification.number_verifier import (
    VerificationResult,
    extract_numbers_from_text,
    extract_numbers_from_tool_results,
    verify_numbers_in_response,
)

# extract_numbers_from_text


class TestExtractFromText:
    def test_plain_integer(self) -> None:
        assert 42.0 in extract_numbers_from_text("You have 42 transactions.")

    def test_currency_dollar(self) -> None:
        nums = extract_numbers_from_text("Cash balance is $45,231.")
        assert 45231.0 in nums

    def test_decimal(self) -> None:
        nums = extract_numbers_from_text("Runway: 8.3 months")
        assert 8.3 in nums

    def test_percentage(self) -> None:
        # % suffix normalises to decimal (42% -> 0.42)
        nums = extract_numbers_from_text("Net margin is 42%.")
        assert any(abs(n - 0.42) < 0.001 for n in nums)

    def test_deduplicated(self) -> None:
        nums = extract_numbers_from_text("You spent $100 and also $100.")
        assert nums.count(100.0) == 1

    def test_no_numbers(self) -> None:
        assert extract_numbers_from_text("No numbers here.") == []

    def test_comma_formatted(self) -> None:
        nums = extract_numbers_from_text("Revenue: $1,234,567")
        assert 1_234_567.0 in nums


# extract_numbers_from_tool_results


class TestExtractFromToolResults:
    def test_flat_dict(self) -> None:
        result = [{"total": 45231.0, "currency": "USD"}]
        nums = extract_numbers_from_tool_results(result)
        assert 45231.0 in nums

    def test_nested_dict(self) -> None:
        result = [{"result": {"months": 8.3, "cash_balance": "50000.00"}}]
        nums = extract_numbers_from_tool_results(result)
        assert 8.3 in nums
        assert 50000.0 in nums

    def test_list_values(self) -> None:
        result = [{"transactions": [{"amount": 100.0}, {"amount": -50.0}]}]
        nums = extract_numbers_from_tool_results(result)
        assert 100.0 in nums
        assert -50.0 in nums

    def test_string_numeric(self) -> None:
        result = [{"mrr": "3500.00"}]
        nums = extract_numbers_from_tool_results(result)
        assert 3500.0 in nums

    def test_bool_ignored(self) -> None:
        result = [{"ok": True, "count": 5}]
        nums = extract_numbers_from_tool_results(result)
        assert True not in nums  # type: ignore[comparison-overlap]
        assert 5.0 in nums


# verify_numbers_in_response


class TestVerifyNumbers:
    def _tool_result(self, **kwargs: object) -> list[dict]:
        return [{"result": kwargs}]

    def test_grounded_number_passes(self) -> None:
        tool_results = self._tool_result(months=8.3)
        result = verify_numbers_in_response("Your runway is 8.3 months.", tool_results)
        assert result.ok is True
        assert result.issues == []

    def test_unknown_number_fails(self) -> None:
        tool_results = self._tool_result(months=8.3)
        result = verify_numbers_in_response(
            "Your runway is 99.9 months.", tool_results, tolerance=0.02
        )
        assert result.ok is False
        assert len(result.issues) > 0

    def test_within_tolerance_passes(self) -> None:
        # 8.3 vs 8.28 - within 2% tolerance
        tool_results = self._tool_result(months=8.28)
        result = verify_numbers_in_response("Runway: 8.3 months.", tool_results, tolerance=0.02)
        assert result.ok is True

    def test_text_without_numbers_needs_no_tools(self) -> None:
        result = verify_numbers_in_response("Hello, how are you?", [])
        assert result.ok is True

    def test_number_without_any_tool_call_fails(self) -> None:
        result = verify_numbers_in_response("Your runway is 9 months.", [])
        assert result.ok is False

    def test_numbers_from_the_conversation_pass(self) -> None:
        result = verify_numbers_in_response(
            "A hire at $5,000 a month is possible.", [], context=["Can I pay someone $5k?"]
        )
        assert result.ok is True

    def test_numbers_in_tool_assumptions_pass(self) -> None:
        tool_results = self._tool_result(
            months=8.3, assumptions=["Burn averaged over last 30 days."]
        )
        text = "Your runway is 8.3 months, based on the last 30 days."
        assert verify_numbers_in_response(text, tool_results).ok is True

    def test_small_numbers_ignored(self) -> None:
        # 1, 2, 3 are too common to be diagnostic
        tool_results = self._tool_result(months=8.3)
        result = verify_numbers_in_response("I found 2 accounts with 1 issue.", tool_results)
        assert result.ok is True

    def test_percentage_grounded(self) -> None:
        # LLM says "42%" and tool returns 42.0 (or 0.42)
        tool_results = self._tool_result(margin=42.0)
        result = verify_numbers_in_response("Your net margin is 42% this month.", tool_results)
        assert result.ok is True

    def test_currency_grounded(self) -> None:
        tool_results = self._tool_result(total=45231.0)
        result = verify_numbers_in_response("Cash balance is $45,231.", tool_results)
        assert result.ok is True

    def test_returns_verification_result_type(self) -> None:
        result = verify_numbers_in_response("Some text 100", [{"result": {"value": 100}}])
        assert isinstance(result, VerificationResult)
