# AI CFO

A conversational AI CFO for solo founders and micro-SMBs. Connects to Stripe, accounting, and bank data. Answers the questions a real CFO would: how long is my runway, can I afford to hire, am I pricing right.

**Status:** Phase 0 (Foundation). See `PRD.md` for the full spec and `CLAUDE.md` for working with the codebase.

## Architecture in one line

Next.js 15 frontend + Supabase (Postgres + Auth + RLS + pgvector) + two FastAPI Python services on Fly.io (ledger compute, AI orchestration). Inngest for background jobs.

## The rule that matters

The LLM never computes numbers. Every numeric value in every response comes from a typed Python tool function and is verified before display. See `PRD.md` §2.3.

## Getting started

Local dev setup will be wired up in Phase 0 (in progress). Until then, see `PRD.md` §12 for the build plan.
