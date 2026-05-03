# Runbook: Incident Response

This is the bare-minimum runbook for the early MVP. Update when we hit our first real incident — past-experience details belong here.

## Severity levels

| Sev | Definition | Response time |
|---|---|---|
| 1 | Hallucinated number reached a customer (data integrity) | < 15 min |
| 1 | Auth bypass / data leak | < 15 min |
| 2 | Service down for all users | < 30 min |
| 2 | Integration sync broken for >10% of customers | < 1 hour |
| 3 | Single customer issue | < 24 hours |
| 4 | Cosmetic, non-blocking | Next sprint |

## On-page

Solo founder phase: Niko is on-call. When the team grows, page rotation moves to the team.

## Sev 1 — Hallucinated number

This is the most important incident type. The number-verifier is the safety net; if it failed to a real customer, that's a Sev 1.

1. **Stop the bleeding:** disable the chat endpoint via a feature flag. Show the safe-fallback message to all in-flight conversations.
2. **Capture the artefact:** the conversation ID, the LLM input, the LLM output, the tool results, the verification result. Save to incident folder.
3. **Determine cause:**
   - Was the verifier called? (logs)
   - Did the verifier mis-classify the number as grounded?
   - Did the tool return wrong data?
   - Was the model output structurally novel (currency format, percent, range)?
4. **Patch the verifier first**, then re-enable chat.
5. **Add a regression test**: the original prompt + tool results should now fail verification.
6. **Notify affected customer**: email, explain, offer a manual review.

## Sev 1 — Auth bypass / data leak

1. Revoke all sessions via Supabase Auth admin API.
2. Rotate `INTERNAL_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and any provider OAuth client secrets.
3. Audit `audit_logs` for the suspect window.
4. Identify affected customers. Notify within 72 hours per GDPR.

## Sev 2 — Service down

1. Check Vercel + Fly.io + Supabase status pages.
2. Check Sentry for spike.
3. If platform-wide: communicate via status page.
4. If our code: roll back the most recent deploy.

## Postmortem

Every Sev 1 and Sev 2 gets a postmortem within 5 business days. Template lives at `docs/runbooks/postmortem-template.md` (TODO once we have one).
