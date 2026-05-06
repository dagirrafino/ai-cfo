"""Tool result shapes.

Every ledger tool function returns one of these models. The verification layer
in the AI service relies on the structural contract — particularly
``source_transaction_ids`` for clickable citations and ``assumptions`` for
narrative honesty.
"""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class ToolResultBase(BaseModel):
    """Base for all tool results."""

    computed_at: datetime
    source_transaction_ids: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)


class RunwayResult(ToolResultBase):
    months: float
    cash_balance: Decimal
    monthly_burn: Decimal
    currency: str


class CashBalanceAccountBreakdown(BaseModel):
    account_id: str
    account_name: str
    balance: Decimal
    currency: str


class CashBalanceResult(ToolResultBase):
    total: Decimal
    by_account: list[CashBalanceAccountBreakdown]
    currency: str


class BurnRateResult(ToolResultBase):
    net_burn: Decimal
    gross_burn: Decimal
    period_days: int
    currency: str


class MRRResult(ToolResultBase):
    mrr: Decimal
    arr: Decimal
    as_of_date: date
    currency: str


class TransactionSummary(BaseModel):
    id: str
    date: date
    description: str
    amount: Decimal
    currency: str


class SearchTransactionsResult(ToolResultBase):
    transactions: list[TransactionSummary]
    total_count: int
    total_amount: Decimal
    query: str
    currency: str
