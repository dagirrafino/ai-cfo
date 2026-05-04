-- =============================================================
-- 0010_monthly_view_functions.sql
-- Monthly aggregate functions for Cash Flow and P&L pages.
-- Both functions return one row per calendar month, newest first.
-- =============================================================

-- ----------------------------------------------------------------
-- Monthly Cash Flow
-- Inflows: all positive transactions (incl. transfers)
-- Outflows: all negative transactions (incl. transfers)
-- Net: sum of all transactions for the month
-- ----------------------------------------------------------------
create or replace function public.get_monthly_cashflow(
  p_workspace_id uuid,
  p_months       int default 12
)
returns table (
  month   date,
  inflow  numeric,
  outflow numeric,
  net     numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    date_trunc('month', date)::date                                        as month,
    coalesce(sum(case when amount > 0 then amount else 0 end), 0)         as inflow,
    coalesce(sum(case when amount < 0 then amount else 0 end), 0)         as outflow,
    coalesce(sum(amount), 0)                                              as net
  from public.transactions
  where workspace_id = p_workspace_id
    and date >= date_trunc('month', current_date - ((p_months - 1)::text || ' months')::interval)
    and is_pending = false
  group by date_trunc('month', date)
  order by 1 desc;
$$;

-- ----------------------------------------------------------------
-- Monthly P&L
-- Revenue:  positive transactions, excluding transfers
-- Expenses: negative transactions, excluding transfers (stored as negative)
-- Net Income: revenue + expenses (expenses already negative)
-- ----------------------------------------------------------------
create or replace function public.get_monthly_pnl(
  p_workspace_id uuid,
  p_months       int default 12
)
returns table (
  month      date,
  revenue    numeric,
  expenses   numeric,
  net_income numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    date_trunc('month', date)::date                                        as month,
    coalesce(sum(case when amount > 0 then amount else 0 end), 0)         as revenue,
    coalesce(sum(case when amount < 0 then amount else 0 end), 0)         as expenses,
    coalesce(sum(amount), 0)                                              as net_income
  from public.transactions
  where workspace_id = p_workspace_id
    and date >= date_trunc('month', current_date - ((p_months - 1)::text || ' months')::interval)
    and is_transfer = false
    and is_pending  = false
  group by date_trunc('month', date)
  order by 1 desc;
$$;

-- ----------------------------------------------------------------
-- Grant execute to Supabase roles
-- ----------------------------------------------------------------
grant execute on function public.get_monthly_cashflow(uuid, int) to anon, authenticated;
grant execute on function public.get_monthly_pnl(uuid, int)      to anon, authenticated;
