# AI CFO

A financial assistant for solo founders that answers questions like "how long is my runway?" in plain English, and checks every number in the answer against real transaction data before showing it.

[Landing page](https://ai-cfo-web-indol.vercel.app) · [Architecture](ARCHITECTURE.md) · [Security](SECURITY.md)

## Why it's built this way

Language models are good at explaining finances and bad at arithmetic. A made-up runway figure could cost a founder their business, so the model here is never allowed to produce a number of its own:

1. The model picks from a set of typed Python tools (runway, burn, MRR, expenses, transaction search).
2. The ledger service runs the tool against the database and returns structured results.
3. A verifier extracts every number from the drafted answer and checks that it appears in those results. If one does not, the answer is not shown.

## Architecture

```mermaid
flowchart LR
    U[Browser] --> W[Next.js web app]
    W --> DB[(Supabase Postgres + RLS)]
    W --> AI[AI service, FastAPI]
    AI --> LLM[LLM API]
    AI --> L[Ledger service, FastAPI]
    L --> DB
```

| Path | What it does |
|---|---|
| `apps/web` | Next.js 15 app: auth, dashboard, cash flow, P&L, chat |
| `services/ledger` | CSV parsing, financial calculations, tool registry |
| `services/ai` | Chat orchestration and number verification |
| `packages/shared-types` | Shared TypeScript types |
| `infra/supabase` | SQL migrations and row-level security policies |

**Stack:** TypeScript, Next.js 15, React 19, Tailwind, Python 3.12, FastAPI, Postgres (Supabase), Inngest

## Status

AI CFO is still in development, with no fixed timeline for the remaining features.

**Built:** sign-in and workspaces, bank CSV import, dashboard, cash flow and P&L pages, chat with verified numbers.

**Not built yet:** Stripe, QuickBooks and Xero connections, scenario modelling, decision journal, weekly digest. The hosted site shows the web app only.

## Run it locally

You need Node 20.10+, pnpm 9, Python 3.12, [uv](https://docs.astral.sh/uv/) and the Supabase CLI.

```bash
pnpm install
cp apps/web/.env.local.example apps/web/.env.local   # then fill in the values
pnpm --filter @ai-cfo/web dev
```

Each Python service has its own setup steps: [ledger](services/ledger/README.md), [AI](services/ai/README.md).

## Tests

```bash
pnpm --filter @ai-cfo/web test
cd services/ledger && uv run pytest
cd services/ai && uv run pytest
```

---

Decision support only. This is not financial, legal or tax advice.
