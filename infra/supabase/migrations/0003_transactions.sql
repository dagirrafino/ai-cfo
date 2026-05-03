-- =============================================================
-- 0003_transactions.sql
-- Transactions: the heart of the system.
-- =============================================================

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  provider_transaction_id text,
  date date not null,
  posted_at timestamptz,
  amount numeric(15, 2) not null,
  currency text not null default 'USD',
  description text,
  merchant text,
  category_id uuid references public.categories(id),
  is_recurring boolean not null default false,
  is_pending boolean not null default false,
  is_transfer boolean not null default false,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Most-used query: workspace transactions ordered by date desc
create index idx_transactions_workspace_date on public.transactions(workspace_id, date desc);
create index idx_transactions_account on public.transactions(account_id);
create index idx_transactions_category on public.transactions(category_id);

-- Idempotent provider sync: same provider_transaction_id within an account is unique
create unique index idx_transactions_provider
  on public.transactions(account_id, provider_transaction_id)
  where provider_transaction_id is not null;

-- Free-text search support (PRD §6.1: search_transactions tool)
create index idx_transactions_description_trgm
  on public.transactions using gin (description gin_trgm_ops)
  where description is not null;

-- Required extension for pg_trgm above
create extension if not exists pg_trgm;

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();
