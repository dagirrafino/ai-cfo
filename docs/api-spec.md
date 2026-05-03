# API Spec

Convention for every endpoint:

- Workspace-scoped endpoints take `workspace_id` either in URL path or auth context
- All return `{ data, error }` shape
- Authenticated via Supabase JWT (`Authorization: Bearer <token>`) for end-user calls
- Internal service-to-service calls use `X-Internal-Key` header

## Next.js routes (apps/web/app/api/)

| Method | Path | Phase | Purpose |
|---|---|---|---|
| GET | `/api/health` | 0 | Liveness check |
| GET | `/api/auth/session` | 0 | Current user session |
| POST | `/api/auth/signout` | 0 | Sign out |
| GET | `/api/workspaces` | 0 | List user's workspaces |
| POST | `/api/workspaces` | 0 | Create new workspace |
| GET | `/api/workspaces/[id]` | 0 | Workspace details |
| PATCH | `/api/workspaces/[id]` | 0 | Update workspace |
| GET | `/api/dashboard` | 1 | Aggregated dashboard data |
| POST | `/api/chat` | 2 | Send message, stream AI response (SSE) |
| GET | `/api/chat/conversations` | 2 | List conversations |
| GET | `/api/chat/conversations/[id]` | 2 | Get conversation with messages |
| GET | `/api/transactions` | 1 | List transactions (paginated, filtered) |
| PATCH | `/api/transactions/[id]` | 1 | Update transaction (recategorize) |
| GET | `/api/metrics/[name]` | 1 | Get specific metric (runway, mrr, burn) |
| POST | `/api/integrations/stripe/connect` | 1 | Initiate Stripe OAuth |
| POST | `/api/integrations/qbo/connect` | 4 | Initiate QBO OAuth |
| POST | `/api/integrations/xero/connect` | 4 | Initiate Xero OAuth |
| POST | `/api/integrations/[id]/sync` | 1 | Manual resync |
| DELETE | `/api/integrations/[id]` | 1 | Disconnect integration |
| POST | `/api/upload/csv` | 1 | Upload bank CSV |
| GET | `/api/decisions` | 3 | List decisions |
| POST | `/api/decisions` | 3 | Log new decision |
| PATCH | `/api/decisions/[id]/review` | 3 | Mark decision reviewed |
| GET | `/api/scenarios` | 3 | List scenarios |
| POST | `/api/scenarios` | 3 | Create scenario |
| GET | `/api/alerts` | 3 | List active alerts |
| PATCH | `/api/alerts/[id]/dismiss` | 3 | Dismiss alert |
| POST | `/api/billing/checkout` | 4 | Create Stripe Checkout session |
| POST | `/api/billing/portal` | 4 | Create Stripe Customer Portal session |
| GET | `/api/export/data` | 4 | Export all workspace data (GDPR) |
| DELETE | `/api/account` | 4 | Delete account + workspace data |
| POST | `/api/webhooks/stripe` | 1 | Stripe webhook |
| POST | `/api/webhooks/plaid` | 6 | Plaid webhook (deferred) |
| POST | `/api/webhooks/inngest` | 0 | Inngest event handler |

## Ledger service (services/ledger, internal)

Auth: `X-Internal-Key`.

| Method | Path | Phase | Purpose |
|---|---|---|---|
| GET | `/health` | 0 | Liveness |
| GET | `/readiness` | 0 | Readiness with DB ping |
| GET | `/internal/ledger/runway/{workspace_id}` | 1 | Compute runway |
| GET | `/internal/ledger/burn/{workspace_id}` | 1 | Compute burn |
| GET | `/internal/ledger/mrr/{workspace_id}` | 1 | Compute MRR/ARR |
| GET | `/internal/ledger/pnl/{workspace_id}` | 2 | Build P&L |
| GET | `/internal/ledger/cash-flow/{workspace_id}` | 2 | Cash flow analysis |
| GET | `/internal/ledger/anomalies/{workspace_id}` | 3 | Detect anomalies |
| POST | `/internal/ledger/snapshot/{workspace_id}` | 1 | Trigger metric snapshot |
| POST | `/internal/ledger/sync/stripe/{integration_id}` | 1 | Sync Stripe data |
| POST | `/internal/ledger/sync/qbo/{integration_id}` | 4 | Sync QBO |
| POST | `/internal/ledger/sync/xero/{integration_id}` | 4 | Sync Xero |
| POST | `/internal/ledger/categorize` | 2 | AI-assisted categorization |

## AI service (services/ai, internal)

Auth: `X-Internal-Key`.

| Method | Path | Phase | Purpose |
|---|---|---|---|
| GET | `/health` | 0 | Liveness |
| POST | `/internal/ai/chat` | 2 | Run chat chain, return streamed response |
| POST | `/internal/ai/digest/{workspace_id}` | 3 | Generate weekly digest |
| POST | `/internal/ai/insights/{workspace_id}` | 3 | Run proactive insights |
| POST | `/internal/ai/decision-review/{decision_id}` | 3 | Review a decision's outcome |
