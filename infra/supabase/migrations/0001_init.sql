-- =============================================================
-- 0001_init.sql
-- Profiles, workspaces, workspace members.
-- The auth.users table is managed by Supabase Auth.
-- =============================================================

-- Required extensions
create extension if not exists "pgcrypto";

-- Updated-at trigger helper, reused across tables.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ----------------------------------------------------------------
-- profiles: 1:1 extension of auth.users
-- ----------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  locale text not null default 'en',
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create a profile row for every new auth user
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------
-- workspaces: a company's view of the product
-- ----------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  owner_id uuid not null references public.profiles(id),
  vertical text check (vertical in ('saas', 'agency', 'ecommerce', 'creator', 'other')),
  base_currency text not null default 'USD',
  fiscal_year_start_month int not null default 1 check (fiscal_year_start_month between 1 and 12),
  plan text not null default 'free' check (plan in ('free', 'starter', 'pro', 'business')),
  stripe_customer_id text,
  stripe_subscription_id text,
  subscription_status text not null default 'inactive',
  trial_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_workspaces_owner on public.workspaces(owner_id);
create index idx_workspaces_slug on public.workspaces(slug);

create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------
-- workspace_members: founders inviting accountants, co-founders
-- ----------------------------------------------------------------
create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'viewer')),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (workspace_id, user_id)
);

create index idx_workspace_members_user on public.workspace_members(user_id);

-- Auto-add the workspace owner as an accepted member
create or replace function public.handle_new_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role, accepted_at)
  values (new.id, new.owner_id, 'owner', now())
  on conflict do nothing;
  return new;
end;
$$;

create trigger on_workspace_created
  after insert on public.workspaces
  for each row execute function public.handle_new_workspace();
