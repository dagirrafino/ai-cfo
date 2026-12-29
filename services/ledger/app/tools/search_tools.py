"""Transaction search tool — lets the AI look up specific transactions.

Registered as ``search_transactions`` in TOOL_REGISTRY.
The pg_trgm index on transactions.description makes ILIKE fast.
"""

from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

import structlog

from app.db import acquire
from app.models.results import SearchTransactionsResult, ToolResultBase, TransactionSummary
from app.tools.tool_registry import TOOL_REGISTRY, ToolContext, ToolDefinition

log = structlog.get_logger(__name__)

_SEARCH_DEF: ToolDefinition = {
    "name": "search_transactions",
    "description": (
        "Search transactions by keyword (description or merchant). "
        "Use to answer questions like 'How much did I spend on AWS?' or "
        "'Show me Stripe payouts last month'. "
        "Returns matching transactions with amounts and the total sum."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "Keyword to search in description or merchant name.",
            },
            "limit": {
                "type": "integer",
                "description": "Max rows to return. Default 20, max 50.",
                "default": 20,
            },
            "days": {
                "type": "integer",
                "description": "Restrict to transactions in the last N days. Omit for all time.",
            },
        },
        "required": ["query"],
    },
}


async def _search_transactions(ctx: ToolContext, inp: dict[str, Any]) -> ToolResultBase:
    query = str(inp.get("query", "")).strip()
    limit = min(int(inp.get("limit", 20)), 50)
    days = inp.get("days")

    if not query:
        query = "%"  # match all if empty

    date_filter = ""
    params: list[Any] = [ctx.workspace_id, f"%{query}%", limit]

    if days:
        date_filter = f"AND date >= current_date - ${len(params) + 1}"
        params.append(int(days))

    async with acquire() as conn:
        rows = await conn.fetch(
            f"""
            SELECT id::text, date, description, merchant, amount, currency
            FROM public.transactions
            WHERE workspace_id = $1::uuid
              AND is_pending = false
              AND (
                description ILIKE $2
                OR merchant ILIKE $2
              )
              {date_filter}
            ORDER BY date DESC
            LIMIT $3
            """,
            *params,
        )

    txns = [
        TransactionSummary(
            id=r["id"],
            date=r["date"],
            description=(r["description"] or r["merchant"] or "Unknown")[:120],
            amount=Decimal(str(r["amount"])),
            currency=r["currency"],
        )
        for r in rows
    ]

    total_amount = sum((t.amount for t in txns), Decimal(0))
    currency = rows[0]["currency"] if rows else "USD"

    log.info(
        "search_transactions.done",
        workspace_id=ctx.workspace_id,
        query=query,
        matches=len(txns),
    )

    return SearchTransactionsResult(
        computed_at=datetime.now(UTC),
        transactions=txns,
        total_count=len(txns),
        total_amount=total_amount,
        query=query,
        currency=currency,
        source_transaction_ids=[t.id for t in txns],
        assumptions=[
            f"Searched last {limit} matching transactions.",
            "Results ordered by date descending.",
        ],
    )


TOOL_REGISTRY["search_transactions"] = (_SEARCH_DEF, _search_transactions)
