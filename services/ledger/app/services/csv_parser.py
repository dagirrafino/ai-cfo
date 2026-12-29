"""CSV transaction parser.

Accepts a raw CSV bytes payload and returns normalised transaction rows
ready for DB insertion. Handles the most common bank export formats:

  Format A: Date, Description, Amount          (signed — negative = expense)
  Format B: Date, Description, Debit, Credit   (separate debit/credit cols)
  Format C: Date, Description, Debit, Credit, Balance

Column names are matched case-insensitively and common aliases are recognised.
"""

from __future__ import annotations

import io
import re
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal, InvalidOperation

import pandas as pd
import structlog

log = structlog.get_logger(__name__)

# --------------------------------------------------------------------------
# Column alias maps
# --------------------------------------------------------------------------
DATE_ALIASES = {"date", "transaction date", "trans date", "txn date", "value date", "posted date"}
DESC_ALIASES = {
    "description",
    "memo",
    "narrative",
    "details",
    "transaction description",
    "transaction details",
    "payee",
    "merchant",
    "reference",
}
AMOUNT_ALIASES = {"amount", "transaction amount", "net amount"}
DEBIT_ALIASES = {"debit", "debit amount", "withdrawals", "withdrawal", "out", "dr"}
CREDIT_ALIASES = {"credit", "credit amount", "deposits", "deposit", "in", "cr"}


def _match_col(columns: list[str], aliases: set[str]) -> str | None:
    """Return the first column whose lower-stripped name is in *aliases*."""
    for col in columns:
        if col.strip().lower() in aliases:
            return col
    return None


@dataclass
class ParsedRow:
    date: date
    description: str
    amount: Decimal  # positive = income, negative = expense
    currency: str = "USD"
    raw: str = ""  # original CSV row for audit


@dataclass
class ParseResult:
    rows: list[ParsedRow] = field(default_factory=list)
    skipped: int = 0
    errors: list[str] = field(default_factory=list)
    date_from: date | None = None
    date_to: date | None = None


def _parse_amount(value: object) -> Decimal | None:
    """Parse a potentially messy currency string into Decimal."""
    if pd.isna(value):
        return None
    s = re.sub(r"[€£¥₹$,\s]", "", str(value)).replace("(", "-").replace(")", "")
    if not s or s == "-":
        return None
    try:
        return Decimal(s)
    except InvalidOperation:
        return None


def _parse_date(value: object) -> date | None:
    """Parse a date string with pandas, returning a date or None."""
    if pd.isna(value):
        return None
    s = str(value).strip()
    # Try common explicit formats first to avoid pandas inference warnings
    for fmt in (
        "%Y-%m-%d",
        "%m/%d/%Y",
        "%d/%m/%Y",
        "%d.%m.%Y",
        "%m-%d-%Y",
        "%d-%m-%Y",
        "%Y%m%d",
        "%b %d, %Y",
        "%B %d, %Y",
    ):
        try:
            from datetime import datetime

            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    # Fall back to pandas inference
    try:
        inferred: date = pd.to_datetime(s, dayfirst=False).date()
        return inferred
    except Exception:
        try:
            inferred = pd.to_datetime(s, dayfirst=True).date()
            return inferred
        except Exception:
            return None


def parse_csv(content: bytes, currency: str = "USD") -> ParseResult:
    """Parse CSV bytes into normalised transaction rows.

    Tries comma, semicolon, and tab separators. Auto-detects column layout.
    """
    result = ParseResult()

    # Try different separators
    df: pd.DataFrame | None = None
    for sep in (",", ";", "\t"):
        try:
            df = pd.read_csv(
                io.BytesIO(content),
                sep=sep,
                dtype=str,
                skip_blank_lines=True,
                on_bad_lines="warn",
            )
            if len(df.columns) >= 2:
                break
        except Exception:
            continue

    if df is None or df.empty:
        result.errors.append("Could not parse CSV — check file format.")
        return result

    # Strip whitespace from column names
    df.columns = [str(c).strip() for c in df.columns]
    cols = list(df.columns)

    date_col = _match_col(cols, DATE_ALIASES)
    desc_col = _match_col(cols, DESC_ALIASES)
    amount_col = _match_col(cols, AMOUNT_ALIASES)
    debit_col = _match_col(cols, DEBIT_ALIASES)
    credit_col = _match_col(cols, CREDIT_ALIASES)

    if not date_col:
        # Try first column as date
        date_col = cols[0]

    if not desc_col and len(cols) > 1:
        desc_col = cols[1]

    log.info(
        "csv_parser.columns_detected",
        date=date_col,
        desc=desc_col,
        amount=amount_col,
        debit=debit_col,
        credit=credit_col,
        total_rows=len(df),
    )

    for _, row in df.iterrows():
        raw = str(dict(row))

        # Parse date
        txn_date = _parse_date(row.get(date_col)) if date_col else None
        if txn_date is None:
            result.skipped += 1
            continue

        # Parse description
        description = str(row.get(desc_col, "")).strip() if desc_col else "Unknown"
        if not description or description.lower() in ("nan", "none", ""):
            description = "Unknown"

        # Parse amount
        amount: Decimal | None = None
        if amount_col:
            amount = _parse_amount(row.get(amount_col))
        elif debit_col or credit_col:
            debit = _parse_amount(row.get(debit_col)) if debit_col else None
            credit = _parse_amount(row.get(credit_col)) if credit_col else None
            # Debit = money out (negative), Credit = money in (positive)
            if debit and debit > 0:
                amount = -abs(debit)
            elif credit and credit > 0:
                amount = abs(credit)

        if amount is None:
            result.skipped += 1
            continue

        result.rows.append(
            ParsedRow(
                date=txn_date,
                description=description[:500],
                amount=amount,
                currency=currency,
                raw=raw,
            )
        )

    # Compute date range
    if result.rows:
        dates = [r.date for r in result.rows]
        result.date_from = min(dates)
        result.date_to = max(dates)

    log.info(
        "csv_parser.done",
        parsed=len(result.rows),
        skipped=result.skipped,
        errors=len(result.errors),
    )
    return result
