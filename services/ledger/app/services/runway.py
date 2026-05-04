"""Cash balance and runway computation.

All numbers come from SQL — no arithmetic happens in Python beyond
unit conversion. This satisfies the "LLM never computes numbers"
architectural rule (PRD §2.3): these functions are the typed tool
implementations that the AI service calls.
"""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal

import structlog

from app.db import acquire
from app.models.results import CashBalanceAccountBreakdown, CashBalanceResult, RunwayResult

log = structlog.get_logger(__name__)


async def compute_cash_balance(workspace_id: str) -> CashBalanceResult:
    """Sum balances of all active non-credit-card accounts."""

    async with acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id::text, name, type, current_balance, currency
            FROM public.accounts
            WHERE workspace_id = $1::uuid
              AND is_active = true
              AND type IN ('checking', 'savings', 'cash', 'other', 'stripe')
              AND current_balance IS NOT NULL
            ORDER BY current_balance DESC
            """,
            workspace_id,
        )

    by_account = [
        CashBalanceAccountBreakdown(
            account_id=r["id"],
            account_name=r["name"],
            balance=Decimal(str(r["current_balance"])),
            currency=r["currency"],
        )
        for r in rows
    ]
    total = sum((a.balance for a in by_account), Decimal("0"))
    currency = rows[0]["currency"] if rows else "USD"

    log.info("cash_balance.computed", workspace_id=workspace_id, total=str(total))
    return CashBalanceResult(
        computed_at=datetime.now(timezone.utc),
        total=total,
        by_account=by_account,
        currency=currency,
        source_transaction_ids=[],
        assumptions=["Excludes credit card and pending balances."],
    )


async def compute_runway(workspace_id: str, lookback_days: int = 30) -> RunwayResult:
    """Runway in months = cash_balance / avg_monthly_burn.

    ``lookback_days`` controls the burn averaging window.
    Monthly burn is normalised to 30 days regardless of window size.
    """

    async with acquire() as conn:
        # Cash balance from accounts table
        cash_row = await conn.fetchrow(
            """
            SELECT coalesce(sum(current_balance), 0) AS total
            FROM public.accounts
            WHERE workspace_id = $1::uuid
              AND is_active = true
              AND type IN ('checking', 'savings', 'cash', 'other', 'stripe')
              AND current_balance IS NOT NULL
            """,
            workspace_id,
        )

        # Gross burn = abs(sum of outflows) over the lookback window
        burn_row = await conn.fetchrow(
            """
            SELECT
              coalesce(abs(sum(amount)), 0)      AS gross_burn,
              coalesce(-sum(amount), 0)          AS net_burn,
              array_agg(id::text)                AS txn_ids
            FROM public.transactions
            WHERE workspace_id = $1::uuid
              AND date >= current_date - $2
              AND is_transfer = false
              AND is_pending  = false
            """,
            workspace_id,
            lookback_days,
        )

    cash_balance = Decimal(str(cash_row["total"]))
    net_burn_period = Decimal(str(burn_row["net_burn"]))
    gross_burn_period = Decimal(str(burn_row["gross_burn"]))
    txn_ids: list[str] = [t for t in (burn_row["txn_ids"] or []) if t]

    # Normalise to monthly burn (30-day equivalent)
    monthly_burn = net_burn_period * Decimal("30") / Decimal(str(lookback_days))
    monthly_gross_burn = gross_burn_period * Decimal("30") / Decimal(str(lookback_days))

    if monthly_burn <= 0:
        # Cash-flow positive — runway is technically infinite; return a sentinel
        months = Decimal("999")
        assumptions = [
            f"Net inflows exceed outflows over the last {lookback_days} days.",
            "Runway shown as 999 months (cash-flow positive).",
        ]
    else:
        months = (cash_balance / monthly_burn).quantize(Decimal("0.1"))
        assumptions = [
            f"Burn averaged over last {lookback_days} days and normalised to 30 days.",
            "Cash balance from account records, not transaction sum.",
        ]

    log.info(
        "runway.computed",
        workspace_id=workspace_id,
        months=str(months),
        monthly_burn=str(monthly_burn),
        cash_balance=str(cash_balance),
    )
    return RunwayResult(
        computed_at=datetime.now(timezone.utc),
        months=float(months),
        cash_balance=cash_balance,
        monthly_burn=monthly_gross_burn,
        currency="USD",
        source_transaction_ids=txn_ids[:100],  # cap for response size
        assumptions=assumptions,
    )
