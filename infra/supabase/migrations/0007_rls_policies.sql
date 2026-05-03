-- =============================================================
-- 0007_rls_policies.sql
-- Row Level Security: every workspace-scoped table is locked down.
-- The is_workspace_member() helper is the canonical access predicate.
-- =============================================================

-- ----------------------------------------------------------------
-- Helper: is the calling user a member of this workspace?
-- ----------------------------------------------------------------
create or replace function public.is_workspace_member(workspace_uuid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = workspace_uuid
      and user_id = auth.uid()
      and accepted_at is not null
  );
$$;

-- Helper: is the calling user an owner or admin of this workspace?
create or replace function public.is_workspace_admin(workspace_uuid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = workspace_uuid
      and user_id = auth.uid()
      and role in ('owner', 'admin')
      and accepted_at is not null
  );
$$;

-- ----------------------------------------------------------------
-- Enable RLS on every relevant table
-- ----------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.integrations enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.metric_snapshots enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.decisions enable row level security;
alter table public.scenarios enable row level security;
alter table public.alerts enable row level security;
alter table public.audit_logs enable row level security;
alter table public.csv_uploads enable row level security;

-- ----------------------------------------------------------------
-- profiles: a user can read/update their own profile
-- ----------------------------------------------------------------
create policy "users_select_own_profile" on public.profiles
  for select using (auth.uid() = id);

create policy "users_update_own_profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- ----------------------------------------------------------------
-- workspaces: members read; owner updates; authenticated users create
-- ----------------------------------------------------------------
create policy "members_select_workspace" on public.workspaces
  for select using (public.is_workspace_member(id));

create policy "users_insert_workspace" on public.workspaces
  for insert with check (auth.uid() = owner_id);

create policy "owner_update_workspace" on public.workspaces
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owner_delete_workspace" on public.workspaces
  for delete using (owner_id = auth.uid());

-- ----------------------------------------------------------------
-- workspace_members: members read; admins manage
-- ----------------------------------------------------------------
create policy "members_select_workspace_members" on public.workspace_members
  for select using (public.is_workspace_member(workspace_id));

create policy "admins_insert_workspace_members" on public.workspace_members
  for insert with check (public.is_workspace_admin(workspace_id));

create policy "admins_update_workspace_members" on public.workspace_members
  for update using (public.is_workspace_admin(workspace_id))
  with check (public.is_workspace_admin(workspace_id));

create policy "admins_delete_workspace_members" on public.workspace_members
  for delete using (public.is_workspace_admin(workspace_id));

-- ----------------------------------------------------------------
-- integrations
-- ----------------------------------------------------------------
create policy "members_select_integrations" on public.integrations
  for select using (public.is_workspace_member(workspace_id));

create policy "admins_write_integrations" on public.integrations
  for all using (public.is_workspace_admin(workspace_id))
  with check (public.is_workspace_admin(workspace_id));

-- ----------------------------------------------------------------
-- accounts
-- ----------------------------------------------------------------
create policy "members_select_accounts" on public.accounts
  for select using (public.is_workspace_member(workspace_id));

create policy "admins_write_accounts" on public.accounts
  for all using (public.is_workspace_admin(workspace_id))
  with check (public.is_workspace_admin(workspace_id));

-- ----------------------------------------------------------------
-- categories: members read system + workspace categories; admins write workspace
-- ----------------------------------------------------------------
create policy "members_select_categories" on public.categories
  for select using (
    workspace_id is null
    or public.is_workspace_member(workspace_id)
  );

create policy "admins_write_categories" on public.categories
  for all using (
    workspace_id is not null and public.is_workspace_admin(workspace_id)
  )
  with check (
    workspace_id is not null and public.is_workspace_admin(workspace_id)
  );

-- ----------------------------------------------------------------
-- transactions
-- ----------------------------------------------------------------
create policy "members_select_transactions" on public.transactions
  for select using (public.is_workspace_member(workspace_id));

create policy "members_insert_transactions" on public.transactions
  for insert with check (public.is_workspace_member(workspace_id));

create policy "members_update_transactions" on public.transactions
  for update using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "admins_delete_transactions" on public.transactions
  for delete using (public.is_workspace_admin(workspace_id));

-- ----------------------------------------------------------------
-- metric_snapshots: read-only via RLS; service role writes from server
-- ----------------------------------------------------------------
create policy "members_select_metric_snapshots" on public.metric_snapshots
  for select using (public.is_workspace_member(workspace_id));

-- ----------------------------------------------------------------
-- conversations: each user reads their own conversations within a workspace they belong to
-- ----------------------------------------------------------------
create policy "users_select_own_conversations" on public.conversations
  for select using (
    public.is_workspace_member(workspace_id) and user_id = auth.uid()
  );

create policy "users_insert_own_conversations" on public.conversations
  for insert with check (
    public.is_workspace_member(workspace_id) and user_id = auth.uid()
  );

create policy "users_update_own_conversations" on public.conversations
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "users_delete_own_conversations" on public.conversations
  for delete using (user_id = auth.uid());

-- ----------------------------------------------------------------
-- messages: read/write only via owning conversation
-- ----------------------------------------------------------------
create policy "users_select_own_messages" on public.messages
  for select using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and c.user_id = auth.uid()
        and public.is_workspace_member(c.workspace_id)
    )
  );

create policy "users_insert_own_messages" on public.messages
  for insert with check (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and c.user_id = auth.uid()
        and public.is_workspace_member(c.workspace_id)
    )
  );

-- ----------------------------------------------------------------
-- decisions
-- ----------------------------------------------------------------
create policy "members_select_decisions" on public.decisions
  for select using (public.is_workspace_member(workspace_id));

create policy "members_write_decisions" on public.decisions
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- ----------------------------------------------------------------
-- scenarios
-- ----------------------------------------------------------------
create policy "members_select_scenarios" on public.scenarios
  for select using (public.is_workspace_member(workspace_id));

create policy "members_write_scenarios" on public.scenarios
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- ----------------------------------------------------------------
-- alerts
-- ----------------------------------------------------------------
create policy "members_select_alerts" on public.alerts
  for select using (public.is_workspace_member(workspace_id));

create policy "members_update_alerts" on public.alerts
  for update using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- ----------------------------------------------------------------
-- audit_logs: read-only for admins
-- ----------------------------------------------------------------
create policy "admins_select_audit_logs" on public.audit_logs
  for select using (
    workspace_id is not null and public.is_workspace_admin(workspace_id)
  );

-- ----------------------------------------------------------------
-- csv_uploads
-- ----------------------------------------------------------------
create policy "members_select_csv_uploads" on public.csv_uploads
  for select using (public.is_workspace_member(workspace_id));

create policy "members_insert_csv_uploads" on public.csv_uploads
  for insert with check (
    public.is_workspace_member(workspace_id) and uploaded_by = auth.uid()
  );
