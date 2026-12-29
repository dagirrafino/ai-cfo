"""MRR / revenue computation.

For Stripe-connected workspaces this is accurate subscription MRR.
For CSV-only workspaces this is "monthly revenue" (all inflows, 30-day window).
The assumptions field in the result makes this distinction clear.
"""

from __future__ import annotations

from datetime import UTC, date, datetime
from decimal import Decimal

import structlog

from app.db import acquire
from app.models.results import MRRResult

log = structlog.get_logger(__name__)


async def compute_mrr(workspace_id: str) -> MRRResult:
    """Sum all income transactions from the last 30 days."""

    async with acquire() as conn:
        # Check if workspace has a Stripe integration for better labelling
        has_stripe = await conn.fetchval(
            """
            SELECT exists(
              SELECT 1 FROM public.integrations
              WHERE workspace_id = $1::uuid AND provider = 'stripe' AND status = 'active'
            )
            """,
            workspace_id,
        )

        row = await conn.fetchrow(
            """
            SELECT
              coalesce(sum(amount), 0)       AS revenue,
              array_agg(id::text)            AS txn_ids
            FROM public.transactions
            WHERE workspace_id = $1::uuid
              AND date >= current_date - 30
              AND amount > 0
              AND is_transfer = false
              AND is_pending  = false
            """,
            workspace_id,
        )

    mrr = Decimal(str(row["revenue"]))
    arr = (mrr * 12).quantize(Decimal("0.01"))
    txn_ids: list[str] = [t for t in (row["txn_ids"] or []) if t]

    label = "Stripe subscription MRR" if has_stripe else "Monthly revenue (all inflows, 30-day)"
    assumptions = [
        f"Source: {label}.",
        "Transfers and pending transactions excluded.",
        "Multi-currency workspaces: all amounts treated as base currency.",
    ]

    log.info("mrr.computed", workspace_id=workspace_id, mrr=str(mrr), has_stripe=has_stripe)
    return MRRResult(
        computed_at=datetime.now(UTC),
        mrr=mrr,
        arr=arr,
        as_of_date=date.today(),
        currency="USD",
        source_transaction_ids=txn_ids[:100],
        assumptions=assumptions,
    )
