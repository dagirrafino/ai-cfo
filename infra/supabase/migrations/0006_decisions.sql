-- =============================================================
-- 0006_decisions.sql
-- Decisions, scenarios, alerts, audit logs, CSV uploads, waitlist.
-- =============================================================

-- ----------------------------------------------------------------
-- decisions: the Decision Journal moat feature
-- ----------------------------------------------------------------
create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  title text not null,
  description text,
  decision_type text check (decision_type in ('hire', 'pricing', 'cut_cost', 'invest', 'fundraise', 'other')),
  assumed_outcome text,
  expected_impact jsonb,
  decision_made_at timestamptz not null default now(),
  review_at timestamptz,
  reviewed_at timestamptz,
  actual_outcome text,
  ai_review jsonb,
  status text not null default 'active' check (status in ('active', 'reviewed', 'archived')),
  created_at timestamptz not null default now()
);

create index idx_decisions_workspace on public.decisions(workspace_id, decision_made_at desc);
create index idx_decisions_review_due
  on public.decisions(review_at)
  where status = 'active' and review_at is not null;

-- ----------------------------------------------------------------
-- scenarios (Phase 1.5)
-- ----------------------------------------------------------------
create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  name text not null,
  description text,
  base_date date not null,
  assumptions jsonb not null,
  results jsonb,
  is_baseline boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_scenarios_workspace on public.scenarios(workspace_id);

create trigger scenarios_set_updated_at
  before update on public.scenarios
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------
-- alerts: proactive notifications
-- ----------------------------------------------------------------
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  type text not null check (type in ('runway', 'anomaly', 'concentration', 'margin', 'integration_error', 'other')),
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  title text not null,
  description text,
  payload jsonb,
  dismissed_at timestamptz,
  dismissed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index idx_alerts_workspace_active
  on public.alerts(workspace_id, created_at desc)
  where dismissed_at is null;

-- ----------------------------------------------------------------
-- audit_logs: compliance + debugging
-- ----------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  actor_user_id uuid references public.profiles(id),
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_workspace on public.audit_logs(workspace_id, created_at desc);
create index idx_audit_logs_action on public.audit_logs(action, created_at desc);

-- ----------------------------------------------------------------
-- csv_uploads: bank exports for users without integrations
-- ----------------------------------------------------------------
create table public.csv_uploads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id),
  filename text not null,
  file_path text not null,
  rows_imported int,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  error text,
  created_at timestamptz not null default now()
);

create index idx_csv_uploads_workspace on public.csv_uploads(workspace_id, created_at desc);

-- ----------------------------------------------------------------
-- waitlist: pre-launch capture (no workspace_id, no RLS — public insert allowed via API)
-- ----------------------------------------------------------------
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  vertical text,
  stage text,
  source text,
  invited_at timestamptz,
  created_at timestamptz not null default now()
);
