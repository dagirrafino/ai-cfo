"""Burn rate computation."""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal

import structlog

from app.db import acquire
from app.models.results import BurnRateResult

log = structlog.get_logger(__name__)


async def compute_burn_rate(workspace_id: str, period_days: int = 30) -> BurnRateResult:
    """Compute gross and net burn over ``period_days``.

    Gross burn  = total outflows (expenses only).
    Net burn    = outflows minus inflows (positive = burning, negative = profitable).
    """

    async with acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT
              coalesce(abs(sum(amount)) filter (where amount < 0), 0) AS gross_burn,
              coalesce(-sum(amount), 0)                               AS net_burn,
              array_agg(id::text) filter (where amount < 0)          AS expense_ids
            FROM public.transactions
            WHERE workspace_id = $1::uuid
              AND date >= current_date - $2
              AND is_transfer = false
              AND is_pending  = false
            """,
            workspace_id,
            period_days,
        )

    txn_ids: list[str] = [t for t in (row["expense_ids"] or []) if t]

    log.info(
        "burn_rate.computed",
        workspace_id=workspace_id,
        period_days=period_days,
        net_burn=str(row["net_burn"]),
    )
    return BurnRateResult(
        computed_at=datetime.now(UTC),
        net_burn=Decimal(str(row["net_burn"])),
        gross_burn=Decimal(str(row["gross_burn"])),
        period_days=period_days,
        currency="USD",
        source_transaction_ids=txn_ids[:100],
        assumptions=[
            f"Computed over last {period_days} days.",
            "Transfers excluded.",
            "Pending transactions excluded.",
        ],
    )
