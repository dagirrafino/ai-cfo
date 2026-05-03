-- =============================================================
-- 0002_integrations.sql
-- OAuth integrations + accounts + categories.
-- =============================================================

-- ----------------------------------------------------------------
-- integrations: OAuth connections to external systems
-- ----------------------------------------------------------------
create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null check (provider in ('stripe', 'qbo', 'xero', 'plaid', 'gusto', 'deel')),
  provider_account_id text,
  access_token_encrypted text not null,
  refresh_token_encrypted text,
  token_expires_at timestamptz,
  scope text,
  status text not null default 'active' check (status in ('active', 'expired', 'revoked', 'error')),
  last_synced_at timestamptz,
  last_error text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_integrations_workspace on public.integrations(workspace_id);
create index idx_integrations_provider on public.integrations(workspace_id, provider);

create trigger integrations_set_updated_at
  before update on public.integrations
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------
-- accounts: bank accounts, credit cards, Stripe accounts, etc.
-- ----------------------------------------------------------------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  integration_id uuid references public.integrations(id) on delete cascade,
  provider_account_id text not null,
  name text not null,
  type text not null check (type in ('checking', 'savings', 'credit_card', 'stripe', 'cash', 'other')),
  currency text not null default 'USD',
  current_balance numeric(15, 2),
  available_balance numeric(15, 2),
  mask text,
  last_synced_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_accounts_workspace on public.accounts(workspace_id);
create unique index idx_accounts_provider on public.accounts(integration_id, provider_account_id);

create trigger accounts_set_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------
-- categories: system + workspace-defined
-- ----------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  name text not null,
  parent_id uuid references public.categories(id),
  type text not null check (type in ('income', 'expense', 'transfer', 'cogs')),
  is_system boolean not null default false,
  color text,
  created_at timestamptz not null default now()
);

create index idx_categories_workspace on public.categories(workspace_id);
create index idx_categories_parent on public.categories(parent_id);

-- System categories have null workspace_id; workspace-specific categories don't
-- conflict with system categories on (workspace_id, name).
create unique index idx_categories_workspace_name
  on public.categories(workspace_id, name)
  where workspace_id is not null;

create unique index idx_categories_system_name
  on public.categories(name)
  where workspace_id is null and is_system = true;
