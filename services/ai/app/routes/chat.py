"""Chat orchestration endpoint — Phase 2 wires the real chain."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import require_internal_key

router = APIRouter(dependencies=[Depends(require_internal_key)])


@router.post("/chat")
async def chat() -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="chat chain lands in Phase 2 (PRD §6.2)",
    )


@router.post("/digest/{workspace_id}")
async def digest(workspace_id: str) -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="weekly digest lands in Phase 3",
    )


@router.post("/insights/{workspace_id}")
async def insights(workspace_id: str) -> dict[str, object]:
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="proactive insights land in Phase 3",
    )
