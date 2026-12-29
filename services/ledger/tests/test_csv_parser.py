"""Unit tests for the CSV parser — no DB or network required."""

from __future__ import annotations

from decimal import Decimal
from textwrap import dedent

from app.services.csv_parser import ParseResult, parse_csv

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def csv(text: str) -> bytes:
    return dedent(text).strip().encode()


# ---------------------------------------------------------------------------
# Format A: Date, Description, Amount  (signed)
# ---------------------------------------------------------------------------


class TestFormatA:
    def test_basic_signed_amount(self) -> None:
        data = csv("""
            Date,Description,Amount
            2024-01-15,Coffee Shop,-4.50
            2024-01-16,Salary,3000.00
            2024-01-17,Groceries,-82.30
        """)
        result = parse_csv(data, currency="USD")
        assert len(result.rows) == 3
        assert result.rows[0].amount == Decimal("-4.50")
        assert result.rows[1].amount == Decimal("3000.00")
        assert result.rows[2].amount == Decimal("-82.30")

    def test_currency_symbols_stripped(self) -> None:
        # Note: comma-formatted numbers must be quoted in CSV — real bank exports do this.
        data = b'Date,Description,Amount\n2024-02-01,Payment,"$1,234.56"\n2024-02-02,Fee,\xe2\x82\xac-50.00\n'
        result = parse_csv(data, currency="USD")
        assert len(result.rows) == 2
        assert result.rows[0].amount == Decimal("1234.56")
        assert result.rows[1].amount == Decimal("-50.00")

    def test_parentheses_as_negative(self) -> None:
        data = csv("""
            Date,Description,Amount
            2024-03-01,Refund,(25.00)
        """)
        result = parse_csv(data, currency="USD")
        assert len(result.rows) == 1
        assert result.rows[0].amount == Decimal("-25.00")

    def test_currency_assigned_correctly(self) -> None:
        data = csv("""
            Date,Description,Amount
            2024-01-01,Test,100
        """)
        result = parse_csv(data, currency="EUR")
        assert result.rows[0].currency == "EUR"

    def test_date_range_computed(self) -> None:
        from datetime import date

        data = csv("""
            Date,Description,Amount
            2024-01-15,A,10
            2024-03-20,B,-5
            2024-02-10,C,7
        """)
        result = parse_csv(data)
        assert result.date_from == date(2024, 1, 15)
        assert result.date_to == date(2024, 3, 20)

    def test_blank_rows_skipped(self) -> None:
        data = csv("""
            Date,Description,Amount
            2024-01-01,Valid,10
            ,,
            2024-01-03,Also valid,-5
        """)
        result = parse_csv(data)
        assert result.skipped >= 1
        assert len(result.rows) == 2

    def test_description_truncated_at_500_chars(self) -> None:
        long_desc = "A" * 600
        data = f"Date,Description,Amount\n2024-01-01,{long_desc},10\n".encode()
        result = parse_csv(data)
        assert len(result.rows[0].description) == 500


# ---------------------------------------------------------------------------
# Format B: Date, Description, Debit, Credit  (separate columns)
# ---------------------------------------------------------------------------


class TestFormatB:
    def test_basic_debit_credit(self) -> None:
        data = csv("""
            Date,Description,Debit,Credit
            2024-01-01,Grocery store,45.20,
            2024-01-02,Payroll,,5000.00
            2024-01-03,Rent,1200.00,
        """)
        result = parse_csv(data)
        assert len(result.rows) == 3
        assert result.rows[0].amount == Decimal("-45.20")  # debit → negative
        assert result.rows[1].amount == Decimal("5000.00")  # credit → positive
        assert result.rows[2].amount == Decimal("-1200.00")

    def test_withdrawal_deposit_aliases(self) -> None:
        data = csv("""
            Date,Details,Withdrawals,Deposits
            2024-01-05,ATM,200.00,
            2024-01-06,Transfer in,,500.00
        """)
        result = parse_csv(data)
        assert result.rows[0].amount == Decimal("-200.00")
        assert result.rows[1].amount == Decimal("500.00")

    def test_out_in_aliases(self) -> None:
        data = csv("""
            Date,Memo,Out,In
            2024-02-01,Expense,99.99,
            2024-02-02,Income,,300.00
        """)
        result = parse_csv(data)
        assert result.rows[0].amount == Decimal("-99.99")
        assert result.rows[1].amount == Decimal("300.00")


# ---------------------------------------------------------------------------
# Format C: Date, Description, Debit, Credit, Balance
# ---------------------------------------------------------------------------


class TestFormatC:
    def test_balance_column_ignored(self) -> None:
        """Balance column should not affect parsed amounts."""
        data = csv("""
            Date,Transaction Details,Debit,Credit,Balance
            2024-01-10,Purchase,150.00,,8500.00
            2024-01-11,Refund,,50.00,8550.00
        """)
        result = parse_csv(data)
        assert len(result.rows) == 2
        assert result.rows[0].amount == Decimal("-150.00")
        assert result.rows[1].amount == Decimal("50.00")


# ---------------------------------------------------------------------------
# Separator detection
# ---------------------------------------------------------------------------


class TestSeparators:
    def test_semicolon_separator(self) -> None:
        data = csv("""
            Date;Description;Amount
            2024-01-01;Coffee;-3.50
            2024-01-02;Salary;2000.00
        """)
        result = parse_csv(data)
        assert len(result.rows) == 2

    def test_tab_separator(self) -> None:
        data = b"Date\tDescription\tAmount\n2024-01-01\tLunch\t-12.00\n"
        result = parse_csv(data)
        assert len(result.rows) == 1
        assert result.rows[0].amount == Decimal("-12.00")


# ---------------------------------------------------------------------------
# Date parsing
# ---------------------------------------------------------------------------


class TestDateParsing:
    def test_iso_date(self) -> None:
        from datetime import date

        data = csv("Date,Description,Amount\n2024-06-15,Test,10")
        result = parse_csv(data)
        assert result.rows[0].date == date(2024, 6, 15)

    def test_us_slash_date(self) -> None:
        from datetime import date

        data = csv("Date,Description,Amount\n01/15/2024,Test,10")
        result = parse_csv(data)
        assert result.rows[0].date == date(2024, 1, 15)

    def test_eu_dot_date(self) -> None:
        from datetime import date

        data = csv("Date,Description,Amount\n15.06.2024,Test,10")
        result = parse_csv(data)
        assert result.rows[0].date == date(2024, 6, 15)

    def test_invalid_date_row_skipped(self) -> None:
        data = csv("""
            Date,Description,Amount
            not-a-date,Bad row,10
            2024-01-01,Good row,5
        """)
        result = parse_csv(data)
        assert result.skipped == 1
        assert len(result.rows) == 1


# ---------------------------------------------------------------------------
# Edge cases
# ---------------------------------------------------------------------------


class TestEdgeCases:
    def test_empty_bytes(self) -> None:
        result = parse_csv(b"")
        assert isinstance(result, ParseResult)
        assert len(result.rows) == 0
        assert len(result.errors) > 0

    def test_header_only(self) -> None:
        result = parse_csv(b"Date,Description,Amount\n")
        assert len(result.rows) == 0

    def test_zero_amount_parsed(self) -> None:
        data = csv("Date,Description,Amount\n2024-01-01,Zero,0.00")
        result = parse_csv(data)
        assert len(result.rows) == 1
        assert result.rows[0].amount == Decimal("0.00")

    def test_description_defaults_to_unknown_when_nan(self) -> None:
        data = csv("""
            Date,Description,Amount
            2024-01-01,,100.00
        """)
        result = parse_csv(data)
        assert result.rows[0].description == "Unknown"

    def test_no_amount_row_skipped(self) -> None:
        data = csv("""
            Date,Description,Amount
            2024-01-01,Valid,50.00
            2024-01-02,Bad amount,not-a-number
        """)
        result = parse_csv(data)
        assert result.skipped == 1
        assert len(result.rows) == 1

    def test_rows_with_both_debit_and_credit_zero(self) -> None:
        """Row with both debit and credit empty/zero should be skipped."""
        data = csv("""
            Date,Description,Debit,Credit
            2024-01-01,Valid row,50.00,
            2024-01-02,Empty row,,
        """)
        result = parse_csv(data)
        assert result.skipped >= 1
        assert len(result.rows) == 1

    def test_real_world_sample_chase(self) -> None:
        """Simulate a Chase-style CSV export."""
        data = csv("""
            Transaction Date,Post Date,Description,Category,Type,Amount,Memo
            01/15/2024,01/16/2024,AMAZON.COM*1A2B3C,Shopping,Sale,-45.99,
            01/16/2024,01/17/2024,DIRECT DEPOSIT,Income,Payment,3500.00,PAYROLL
            01/18/2024,01/19/2024,STARBUCKS #1234,Food & Drink,Sale,-6.75,
        """)
        result = parse_csv(data)
        # Amount column matched → 3 rows
        assert len(result.rows) == 3
        amounts = {r.description: r.amount for r in result.rows}
        assert amounts.get("DIRECT DEPOSIT") == Decimal("3500.00")
