# Security

This file is the implementation companion to PRD §10. It documents the security posture in concrete terms — what we do, where it lives in the code, and what triggers a re-review.

## Authentication

- Supabase Auth: email + password, magic link, Google OAuth.
- JWT-based sessions, 7-day expiry, refresh token rotation enabled (`infra/supabase/config.toml`).
- All API routes verify the session via `apps/web/lib/supabase/server.ts` or `middleware.ts`.

## Authorisation (RLS)

- Every workspace-scoped table enables Row Level Security.
- Single canonical predicate: `public.is_workspace_member(workspace_uuid uuid)`.
- Admin operations gated by `public.is_workspace_admin(workspace_uuid uuid)`.
- The service-role key bypasses RLS and is **only** used server-side, **only** for operations that legitimately cross workspaces (metric snapshot rollups, system jobs).

If you find yourself reaching for the service-role key from a route that handles user requests: stop. The right answer is almost always to use the user-scoped client and let RLS enforce access.

## Encryption

| Layer | Mechanism |
|---|---|
| In transit | TLS 1.3 enforced at every hop (Vercel, Supabase, Fly.io) |
| At rest | Supabase Postgres AES-256 |
| OAuth tokens | Encrypted at the application layer with Supabase `pgsodium` (or AWS KMS) before storage in `integrations.access_token_encrypted` |

## Token handling rules

- Never log auth tokens (filtered in `logging_config.py` and Sentry scrubbing config).
- Never expose tokens in API responses.
- Rotate refresh tokens on use.
- Revoke tokens on integration disconnect (`/api/integrations/[id]` DELETE).

## PII handling

- Mask account numbers in the UI: last 4 digits only.
- Never log full account numbers, even at debug level.
- Sentry scrubbing config (Phase 4) filters PII before transmission.
- No facial images, biometrics, or sensitive identity documents.

## Audit logging

The `audit_logs` table records every sensitive action. Required entries:

- Sign-in / sign-out
- Integration connect / disconnect
- Data export
- Account deletion
- Workspace member changes
- Subscription changes

The trigger to write a log lives in the route handler that performs the action — there is no central middleware (intentional: we want it visible per call site).

## Webhook signature verification

Every webhook handler validates a signing secret before processing:

- `apps/web/app/api/webhooks/stripe/route.ts` → Stripe `webhookSecret`
- `apps/web/app/api/webhooks/plaid/route.ts` → Plaid `verification_token`
- `apps/web/app/api/webhooks/inngest/route.ts` → Inngest signing key (handled by `serve()`)

A handler that processes an unverified payload is a bug.

## Disclaimers

Every AI response carries a footer (PRD §10.7):

> AI-generated using your connected data. Not financial, legal, or tax advice. Verify before acting on important decisions.

## Compliance roadmap (PRD §10.6)

| Stage | Compliance step |
|---|---|
| MVP launch | Privacy Policy, ToS, GDPR data export + deletion, encryption |
| $5k MRR | Lawyer review, formal DPA template |
| $10k MRR | SOC 2 Type 1 (Vanta or Drata) |
| $50k MRR | SOC 2 Type 2 |
| $100k MRR + EU customers | Standard Contractual Clauses, EU data residency option |

## Reporting a vulnerability

Email security@ai-cfo.example with details. We respond within 48 hours during business days. Please do not file public GitHub issues for security findings.

## Triggers for a re-review

Open this file again and re-evaluate when any of these happen:

- A new integration is added (new OAuth surface)
- A new background job touches user data
- The service-role key is used in a route that handles user requests (this should be impossible — but verify)
- A dependency in `apps/web/package.json` or any `pyproject.toml` is bumped past a major version
- We add a new third-party data processor
