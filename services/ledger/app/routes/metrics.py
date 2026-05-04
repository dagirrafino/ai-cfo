"""Metric routes — gated by the internal API key.

All computation is delegated to service modules so numbers come from
typed Python functions, not inline arithmetic (PRD §2.3).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.auth import require_internal_key
from app.models.results import BurnRateResult, CashBalanceResult, MRRResult, RunwayResult
from app.services.burn import compute_burn_rate
from app.services.mrr import compute_mrr
from app.services.runway import compute_cash_balance, compute_runway

router = APIRouter(
    prefix="/internal/ledger",
    dependencies=[Depends(require_internal_key)],
)


@router.get("/runway/{workspace_id}", response_model=RunwayResult)
async def get_runway(workspace_id: str, lookback_days: int = 30) -> RunwayResult:
    return await compute_runway(workspace_id, lookback_days=lookback_days)


@router.get("/burn/{workspace_id}", response_model=BurnRateResult)
async def get_burn(workspace_id: str, period_days: int = 30) -> BurnRateResult:
    return await compute_burn_rate(workspace_id, period_days=period_days)


@router.get("/mrr/{workspace_id}", response_model=MRRResult)
async def get_mrr(workspace_id: str) -> MRRResult:
    return await compute_mrr(workspace_id)


@router.get("/cash-balance/{workspace_id}", response_model=CashBalanceResult)
async def get_cash_balance(workspace_id: str) -> CashBalanceResult:
    return await compute_cash_balance(workspace_id)


class DashboardMetrics(BaseModel):
    cash_balance: CashBalanceResult
    burn: BurnRateResult
    mrr: MRRResult
    runway: RunwayResult


@router.get("/dashboard/{workspace_id}", response_model=DashboardMetrics)
async def get_dashboard_metrics(workspace_id: str) -> DashboardMetrics:
    """Single endpoint to fetch all four dashboard KPIs in parallel."""
    import asyncio

    cash, burn, mrr, runway = await asyncio.gather(
        compute_cash_balance(workspace_id),
        compute_burn_rate(workspace_id),
        compute_mrr(workspace_id),
        compute_runway(workspace_id),
    )
    return DashboardMetrics(cash_balance=cash, burn=burn, mrr=mrr, runway=runway)
