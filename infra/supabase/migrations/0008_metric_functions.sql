-- =============================================================
-- 0008_metric_functions.sql
-- Postgres-native metric functions used by the dashboard (Phase 1)
-- and as the ground-truth for ledger service tool calls (Phase 2+).
-- All functions are SECURITY DEFINER so they run as the DB owner
-- and can aggregate across workspace data safely.
-- =============================================================

-- ----------------------------------------------------------------
-- Cash balance: sum of all non-credit-card active account balances
-- ----------------------------------------------------------------
create or replace function public.get_cash_balance(p_workspace_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(current_balance), 0)
  from public.accounts
  where workspace_id = p_workspace_id
    and is_active = true
    and type in ('checking', 'savings', 'cash', 'other', 'stripe')
    and current_balance is not null;
$$;

-- ----------------------------------------------------------------
-- Gross burn: total outflows (negative transactions) over a window
-- Returns a positive number representing total spent.
-- ----------------------------------------------------------------
create or replace function public.get_gross_burn(
  p_workspace_id uuid,
  p_days        int default 30
)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(abs(sum(amount)), 0)
  from public.transactions
  where workspace_id = p_workspace_id
    and date >= current_date - p_days
    and amount < 0
    and is_transfer = false
    and is_pending  = false;
$$;

-- ----------------------------------------------------------------
-- Net burn: outflows minus inflows over the window.
-- Positive = burning cash. Negative = cash-flow positive.
-- ----------------------------------------------------------------
create or replace function public.get_net_burn(
  p_workspace_id uuid,
  p_days        int default 30
)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(-sum(amount), 0)        -- flip sign: positive = burning
  from public.transactions
  where workspace_id = p_workspace_id
    and date >= current_date - p_days
    and is_transfer = false
    and is_pending  = false;
$$;

-- ----------------------------------------------------------------
-- MRR: sum of positive (income) transactions in the last 30 days.
-- For CSV-sourced data this is "monthly revenue", not strict MRR.
-- Stripe-sourced data tagged with category 'revenue' is preferred.
-- ----------------------------------------------------------------
create or replace function public.get_mrr(p_workspace_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(amount), 0)
  from public.transactions
  where workspace_id = p_workspace_id
    and date >= current_date - 30
    and amount > 0
    and is_transfer = false
    and is_pending  = false;
$$;

-- ----------------------------------------------------------------
-- Runway: cash_balance / monthly_burn (in months). NULL when burn = 0.
-- ----------------------------------------------------------------
create or replace function public.get_runway_months(p_workspace_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.get_net_burn(p_workspace_id, 30) <= 0 then 9999  -- cash-flow positive sentinel
    else round(
      public.get_cash_balance(p_workspace_id) /
      public.get_net_burn(p_workspace_id, 30),
      1
    )
  end;
$$;

-- ----------------------------------------------------------------
-- Recent transactions: ordered list for dashboard widget.
-- Uses RLS-safe approach: called server-side with service role.
-- ----------------------------------------------------------------
create or replace function public.get_recent_transactions(
  p_workspace_id uuid,
  p_limit        int default 10
)
returns table (
  id          uuid,
  date        date,
  description text,
  amount      numeric,
  currency    text,
  account_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    t.id,
    t.date,
    coalesce(t.description, t.merchant, 'Unknown') as description,
    t.amount,
    t.currency,
    a.name as account_name
  from public.transactions t
  join public.accounts a on a.id = t.account_id
  where t.workspace_id = p_workspace_id
    and t.is_pending   = false
  order by t.date desc, t.created_at desc
  limit p_limit;
$$;

-- ----------------------------------------------------------------
-- Grant execute to anon + authenticated (Supabase roles)
-- ----------------------------------------------------------------
grant execute on function public.get_cash_balance(uuid)              to anon, authenticated;
grant execute on function public.get_gross_burn(uuid, int)           to anon, authenticated;
grant execute on function public.get_net_burn(uuid, int)             to anon, authenticated;
grant execute on function public.get_mrr(uuid)                       to anon, authenticated;
grant execute on function public.get_runway_months(uuid)             to anon, authenticated;
grant execute on function public.get_recent_transactions(uuid, int)  to anon, authenticated;
