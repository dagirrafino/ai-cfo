# Supabase

This directory holds the Postgres schema, RLS policies, and seed data for AI CFO.

## Migrations

| File | Purpose |
|---|---|
| `0001_init.sql` | Profiles, workspaces, workspace_members, helper triggers |
| `0002_integrations.sql` | OAuth integrations, accounts, categories |
| `0003_transactions.sql` | Transactions + pg_trgm |
| `0004_metrics.sql` | Daily metric snapshots |
| `0005_conversations.sql` | Chat conversations and messages |
| `0006_decisions.sql` | Decisions, scenarios, alerts, audit_logs, csv_uploads, waitlist |
| `0007_rls_policies.sql` | Row Level Security on every workspace-scoped table |
| `0008_metric_functions.sql` | Dashboard metrics |
| `0009_csv_uploads.sql` | CSV upload records |
| `0010_monthly_view_functions.sql` | Monthly cash flow and P&L |

Migrations are designed to run in numeric order against an empty database.
The `is_workspace_member()` helper in `0007_rls_policies.sql` is the canonical
predicate used by every workspace-scoped policy. Do not write a workspace-scoped
policy that bypasses it.

## Local development

```bash
# Install the Supabase CLI: https://supabase.com/docs/guides/cli
supabase start          # spins up Postgres, Studio, GoTrue, etc. via Docker
supabase db reset       # applies migrations + seed.sql
```

## Production setup

1. Create a project at https://supabase.com/dashboard
2. Link the local CLI: `supabase link --project-ref <ref>`
3. Push migrations: `supabase db push`
4. Apply seed once: `psql $DATABASE_URL -f seed.sql`
5. Configure auth providers (Google OAuth) in the Supabase dashboard
6. Add the Supabase URL + anon + service role keys to `.env.local` and Vercel env

## Type generation

After any schema change, regenerate TypeScript types:

```bash
supabase gen types typescript --linked > ../../packages/shared-types/src/database.ts
```
