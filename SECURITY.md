# Security

## What is in place

- Sign-in is handled by Supabase Auth.
- Every table with workspace data has row-level security. The policies are in `infra/supabase/migrations/0007_rls_policies.sql`.
- The service-role key bypasses those policies and is only used on the server.
- The Python services accept calls only with a shared key (`INTERNAL_API_KEY`).
- Secrets come from environment variables. The `.env` example files contain names only.

## Not in place yet

- Data export and account deletion in the app
- Audit logging of sensitive actions
- Rate limiting

## Reporting a vulnerability

Please email [contact.serafino@proton.me](mailto:contact.serafino@proton.me) instead of opening a public issue.
