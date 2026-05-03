# Runbook: Customer Data Deletion

GDPR / DPA: customer requests full deletion of their data.

## Trigger

- Customer hits the "Delete account" flow in `/settings/danger-zone` (Phase 4)
- Customer emails support requesting deletion (manual fallback)

## Steps

1. Verify the requester owns the account.
   - Check ownership in `workspaces.owner_id`.
   - If a workspace member (not owner) requests, redirect them to the owner.

2. Soft-delete the workspace.
   - Set `workspaces.deleted_at = now()`.
   - Trigger the cascading job that revokes integrations and clears tokens.

3. Revoke OAuth tokens at the providers.
   - Stripe Connect: revoke connected account access.
   - QBO: call `/v3/disconnect`.
   - Xero: call `/connections/{tenantId}` DELETE.
   - Plaid (Phase 6): call `/item/remove`.

4. Wait the soft-delete window: 30 days (PRD §11).

5. Permanent delete via cascading FK chain:
   - `delete from workspaces where id = ...` cascades to integrations, accounts, transactions, conversations, messages, decisions, scenarios, alerts, csv_uploads, audit_logs.
   - `delete from auth.users where id = workspace.owner_id` if no other workspaces.

6. Wipe Supabase Storage uploads (CSV files) referenced in `csv_uploads.file_path`.

7. Audit log entry: `account_deleted` with workspace_id and actor_user_id.

8. Email confirmation to the (now-deleted) owner email.

## Verification

After step 5: `select count(*) from transactions where workspace_id = ...` returns 0.
After step 6: storage path no longer exists.
