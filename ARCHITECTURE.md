# Architecture

This document is the technical companion to `PRD.md`. Read it once, refer back when working in any service.

## The principle that matters

**The LLM never computes numbers.** Every numeric value rendered by the AI flows through one of the typed Python tool functions exposed by the ledger service. The verification layer in the AI service extracts every numeric token from the model's output and confirms it appears in the collected tool results before returning anything to the user.

This is non-negotiable (PRD §2.3). Hallucinated runway numbers can bankrupt customers; one viral story about that ends the company.

## Logical view

```
┌─────────────────────────────────────────────────────────────────┐
│                         User (browser)                          │
└─────────────────────────────┬───────────────────────────────────┘
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│        Next.js app on Vercel (apps/web)                         │
│  - App Router pages, server components, server actions          │
│  - Light API routes (/api/...)                                  │
│  - Streamed AI responses via Vercel AI SDK                      │
│  - Supabase JS client (RLS-aware)                               │
└──────────┬──────────────────────────────────┬───────────────────┘
           ▼                                  ▼
┌──────────────────────┐    ┌──────────────────────────────────┐
│ Supabase (Postgres)  │    │ Python services on Fly.io        │
│ - auth.users         │    │  ┌─────────────────────────────┐ │
│ - profiles, workspaces, │  │  │ Ledger (services/ledger)    │ │
│   transactions, …    │    │  │ - asyncpg pool              │ │
│ - pgvector for       │◄───┤  │ - typed tool functions      │ │
│   embeddings         │    │  │ - sync workers (Stripe, …)  │ │
│ - RLS on every       │    │  └─────────────────────────────┘ │
│   workspace table    │    │  ┌─────────────────────────────┐ │
└──────────────────────┘    │  │ AI (services/ai)            │ │
                            │  │ - Anthropic / OpenAI clients │ │
                            │  │ - chains/, verification/    │ │
                            │  │ - calls ledger via httpx    │ │
                            │  └─────────────────────────────┘ │
                            └──────────────────────────────────┘
                                          ▲
                                          │
                            ┌──────────────────────────────────┐
                            │ Inngest (background jobs)        │
                            │ - daily integration sync         │
                            │ - weekly digest send             │
                            │ - anomaly detection              │
                            │ - metric snapshot rollups        │
                            └──────────────────────────────────┘
```

## Trust boundaries

| Boundary | Auth mechanism |
|---|---|
| Browser ↔ Next.js | Supabase JWT in cookies; middleware refreshes sessions on every request |
| Next.js ↔ Supabase | RLS via end-user JWT for client-side reads; service-role key only for server-only writes that legitimately bypass RLS |
| Next.js ↔ ledger / ai service | Shared `INTERNAL_API_KEY` header, plus Fly.io private network (services not exposed publicly) |
| ai service ↔ ledger service | Same `INTERNAL_API_KEY` header |
| Inngest ↔ Next.js | Inngest signing key validates webhook signature |
| Webhooks (Stripe, Plaid) | Provider-issued signing secret validated in `apps/web/app/api/webhooks/<provider>/route.ts` |

## Data flow: a single chat question

1. User sends a message to `POST /api/chat` in Next.js.
2. Route handler verifies the user, loads the conversation, then calls the AI service over the internal network.
3. AI service builds the system prompt with workspace context, calls Claude Sonnet 4.5 with the tool catalog from the ledger registry.
4. Model picks one or more tools. AI service dispatches each call to the ledger service via `ledger_client`.
5. Ledger service executes the typed function, returning a `ToolResultBase` with `source_transaction_ids`.
6. AI service feeds tool results back into a second model call. The model synthesises the final answer.
7. **Verification layer** extracts every numeric token from the answer and confirms each appears in the tool results within tolerance. If any number fails, regenerate; if it fails again, return the safe fallback.
8. AI service streams the verified response back to the Next.js route, which streams to the browser.
9. Both messages are written to `messages` with citations attached.

## Tool catalog

Defined in `services/ledger/app/tools/`. Each tool:

- Is a typed Python coroutine with structured input
- Returns a Pydantic `ToolResultBase` subclass
- Includes `source_transaction_ids` for citations
- Has a JSON Schema definition exposed to the Anthropic API

Phase 1 lands the first ~10 tools; Phase 2 expands to the ~25 listed in PRD §6.1.

## RLS pattern

Every workspace-scoped table enables RLS in `infra/supabase/migrations/0007_rls_policies.sql`. The canonical predicate is:

```sql
public.is_workspace_member(workspace_uuid uuid) returns boolean
```

Membership requires `accepted_at is not null`; pending invites do not grant access. Admin-only operations (delete, integration management) use `is_workspace_admin()`.

The service-role key bypasses RLS — use it only on the server, only when the operation is explicitly cross-workspace (e.g. metric snapshots, the heartbeat job).

## Background jobs (Inngest)

Defined in `apps/web/lib/inngest/functions/` and exposed via `apps/web/app/api/webhooks/inngest/route.ts`. Phase 0 only ships `heartbeat`. Phase 1 + 3 add:

- `sync_stripe_daily` (Phase 1)
- `sync_qbo_daily` (Phase 4)
- `snapshot_metrics_daily` (Phase 1)
- `weekly_digest_monday_7am_local` (Phase 3)
- `detect_anomalies_daily` (Phase 3)
- `decision_review_due_check_daily` (Phase 3)

## Error budget

PRD §11 sets 99.5% uptime for MVP. The verification layer must fail safely: if a number cannot be grounded, the user sees a fallback message, never a wrong number. This is the single most important reliability invariant in the product.

## Observability

- Errors → Sentry (Phase 4)
- Product analytics → PostHog (Phase 4)
- Logs → structured JSON via `structlog` in Python services; pino-style in Next.js
- Audit trail → `audit_logs` table for every sensitive action

## What this architecture does NOT solve

- Multi-currency consolidation (Phase 3)
- Multi-entity reporting (Phase 3)
- Real-time collaboration on the same conversation (Phase 3+)
- Offline mode / native mobile (Phase 3+)
