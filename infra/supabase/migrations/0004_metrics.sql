-- =============================================================
-- 0004_metrics.sql
-- Daily metric snapshots for fast dashboard reads.
-- =============================================================

create table public.metric_snapshots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  date date not null,
  metric_name text not null,
  value numeric(15, 4),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index idx_metrics_unique on public.metric_snapshots(workspace_id, date, metric_name);
create index idx_metrics_workspace_date on public.metric_snapshots(workspace_id, date desc);
create index idx_metrics_name on public.metric_snapshots(workspace_id, metric_name, date desc);
