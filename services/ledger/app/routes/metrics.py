"""Metric routes — gated by the internal API key.

Phase 0 ships with stubbed endpoints that return 501. Phase 1 wires the real
implementations from the `services/` package.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import require_internal_key

router = APIRouter(dependencies=[Depends(require_internal_key)])


@router.get("/runway/{workspace_id}")
async def get_runway(workspace_id: str) -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="get_runway lands in Phase 1",
    )


@router.get("/burn/{workspace_id}")
async def get_burn(workspace_id: str) -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="get_burn lands in Phase 1",
    )


@router.get("/mrr/{workspace_id}")
async def get_mrr(workspace_id: str) -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="get_mrr lands in Phase 1",
    )
