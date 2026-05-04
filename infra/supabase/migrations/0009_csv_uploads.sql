-- =============================================================
-- 0009_csv_uploads.sql
-- Tracks CSV file uploads: status, row counts, errors.
-- Enables idempotent re-processing and audit trail.
-- =============================================================

create table public.csv_uploads (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  account_id    uuid references public.accounts(id) on delete set null,
  uploaded_by   uuid not null references public.profiles(id),
  file_name     text not null,
  file_size     int,
  storage_path  text,                            -- Supabase Storage path
  status        text not null default 'pending'
                  check (status in ('pending','processing','done','error')),
  row_count     int,
  imported_count int,
  skipped_count  int,
  error_detail  text,
  date_from     date,
  date_to       date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index idx_csv_uploads_workspace on public.csv_uploads(workspace_id, created_at desc);

create trigger csv_uploads_set_updated_at
  before update on public.csv_uploads
  for each row execute function public.set_updated_at();

-- RLS
alter table public.csv_uploads enable row level security;

create policy "workspace members can manage their uploads"
  on public.csv_uploads
  for all
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
