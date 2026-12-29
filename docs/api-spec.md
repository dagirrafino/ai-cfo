# API

## Web app (`apps/web/app/api`)

These routes use the Supabase session cookie, except the health check and the Inngest webhook.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness check |
| POST | `/api/chat` | Ask a question |
| GET | `/api/chat?conversation_id=` | Load a conversation |
| POST | `/api/upload/csv` | Import a bank CSV |
| GET, POST, PUT | `/api/webhooks/inngest` | Inngest handler |

## Ledger service (`services/ledger`)

Everything under `/internal` needs the `X-Internal-Key` header. Run the service locally and open `/docs` for the full reference.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness check |
| GET | `/readiness` | Checks the database connection |
| GET | `/internal/ledger/tools` | List tool definitions |
| POST | `/internal/ledger/tools/{name}` | Run a tool |

## AI service (`services/ai`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness check |
| POST | `/internal/ai/chat` | Answer a question |
