"""CSV ingest route.

POST /internal/ledger/ingest/csv
  Accepts a multipart form with:
    - file      : CSV file
    - workspace_id : string (UUID)
    - account_id   : string (UUID)
    - currency     : optional ISO-4217 (default 'USD')

Returns a JSON summary of what was imported.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import structlog
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel

from app.auth import require_internal_key
from app.db import acquire
from app.services.csv_parser import parse_csv

log = structlog.get_logger(__name__)

router = APIRouter(
    prefix="/internal/ledger",
    dependencies=[Depends(require_internal_key)],
)

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


class IngestSummary(BaseModel):
    upload_id: str
    imported: int
    skipped: int
    duplicate: int
    date_from: str | None
    date_to: str | None
    errors: list[str]


@router.post("/ingest/csv", response_model=IngestSummary)
async def ingest_csv(
    workspace_id: str = Form(...),
    account_id: str = Form(...),
    upload_id: str = Form(...),
    currency: str = Form(default="USD"),
    file: UploadFile = File(...),
) -> IngestSummary:
    """Parse a CSV and bulk-insert transactions into the workspace."""

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 10 MB limit.",
        )

    log.info(
        "ingest.csv.start",
        workspace_id=workspace_id,
        account_id=account_id,
        file_name=file.filename,
        size=len(content),
    )

    result = parse_csv(content, currency=currency.upper())

    if result.errors and not result.rows:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=result.errors)

    imported = 0
    duplicate = 0

    try:
        async with acquire() as conn:
            # Mark upload as processing
            await conn.execute(
                """
                UPDATE public.csv_uploads
                SET status = 'processing', updated_at = now()
                WHERE id = $1::uuid
                """,
                upload_id,
            )

            # Bulk insert — skip duplicates via conflict on provider_transaction_id
            # CSV rows don't have provider IDs so we use a deterministic hash:
            # (account_id, date, description, amount) as the dedup key.
            for row in result.rows:
                provider_id = f"csv:{account_id}:{row.date}:{row.description[:80]}:{row.amount}"
                try:
                    await conn.execute(
                        """
                        INSERT INTO public.transactions (
                            id, workspace_id, account_id,
                            provider_transaction_id,
                            date, amount, currency, description,
                            metadata, created_at, updated_at
                        ) VALUES (
                            gen_random_uuid(), $1::uuid, $2::uuid,
                            $3,
                            $4, $5, $6, $7,
                            $8::jsonb, now(), now()
                        )
                        ON CONFLICT (account_id, provider_transaction_id)
                        WHERE provider_transaction_id IS NOT NULL
                        DO NOTHING
                        """,
                        workspace_id,
                        account_id,
                        provider_id,
                        row.date,
                        float(row.amount),
                        row.currency,
                        row.description,
                        '{"source": "csv"}',
                    )
                    imported += 1
                except Exception as exc:
                    log.warning("ingest.row.skip", error=str(exc), row=str(row.date))
                    duplicate += 1

            # Recompute account balance from imported transactions
            await conn.execute(
                """
                UPDATE public.accounts
                SET current_balance = (
                    SELECT sum(amount)
                    FROM public.transactions
                    WHERE account_id = $1::uuid
                ),
                last_synced_at = now(),
                updated_at = now()
                WHERE id = $1::uuid
                """,
                account_id,
            )

            # Mark upload done
            await conn.execute(
                """
                UPDATE public.csv_uploads
                SET status         = 'done',
                    row_count      = $2,
                    imported_count = $3,
                    skipped_count  = $4,
                    date_from      = $5,
                    date_to        = $6,
                    updated_at     = now()
                WHERE id = $1::uuid
                """,
                upload_id,
                len(result.rows) + result.skipped,
                imported,
                result.skipped + duplicate,
                result.date_from,
                result.date_to,
            )

    except Exception as exc:
        log.error("ingest.csv.error", upload_id=upload_id, error=str(exc))
        # Best-effort: mark the upload as failed so the UI can surface the error
        try:
            async with acquire() as conn:
                await conn.execute(
                    """
                    UPDATE public.csv_uploads
                    SET status       = 'error',
                        error_detail = $2,
                        updated_at   = now()
                    WHERE id = $1::uuid
                    """,
                    upload_id,
                    str(exc)[:500],
                )
        except Exception:
            pass
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Import failed: {exc}",
        )

    log.info(
        "ingest.csv.done",
        workspace_id=workspace_id,
        imported=imported,
        skipped=result.skipped,
        duplicate=duplicate,
    )

    return IngestSummary(
        upload_id=upload_id,
        imported=imported,
        skipped=result.skipped,
        duplicate=duplicate,
        date_from=result.date_from.isoformat() if result.date_from else None,
        date_to=result.date_to.isoformat() if result.date_to else None,
        errors=result.errors,
    )


class AccountOut(BaseModel):
    id: str
    name: str
    type: str
    currency: str
    current_balance: float | None


@router.get("/accounts/{workspace_id}", response_model=list[AccountOut])
async def list_accounts(workspace_id: str) -> list[AccountOut]:
    """List accounts for a workspace (used by ingest flow to pick target account)."""

    async with acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id::text, name, type, currency, current_balance
            FROM public.accounts
            WHERE workspace_id = $1::uuid AND is_active = true
            ORDER BY name
            """,
            workspace_id,
        )
    return [AccountOut(**dict(r)) for r in rows]


class CreateAccountIn(BaseModel):
    workspace_id: str
    name: str
    type: str = "checking"
    currency: str = "USD"


@router.post("/accounts", response_model=AccountOut, status_code=status.HTTP_201_CREATED)
async def create_account(body: CreateAccountIn) -> AccountOut:
    """Create a bare account (e.g. for CSV upload target)."""

    async with acquire() as conn:
        row = await conn.fetchrow(
            """
            INSERT INTO public.accounts (
                id, workspace_id, provider_account_id, name, type, currency,
                current_balance, is_active, created_at, updated_at
            ) VALUES (
                gen_random_uuid(), $1::uuid, $2, $3, $4, $5,
                0, true, now(), now()
            )
            RETURNING id::text, name, type, currency, current_balance
            """,
            body.workspace_id,
            f"csv-{uuid.uuid4().hex[:8]}",
            body.name,
            body.type,
            body.currency.upper(),
        )
    return AccountOut(**dict(row))
