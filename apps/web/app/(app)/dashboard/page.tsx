import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Wallet, TrendingDown, DollarSign, Timer } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getUserWorkspace } from '@/lib/actions/workspace';
import { MetricCard } from '@/components/dashboard/metric-card';
import { RecentTransactions } from '@/components/dashboard/recent-transactions';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Dashboard' };

function fmtCurrency(value: number, currency = 'USD'): string {
  if (value >= 1_000_000) {
    return `${new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 1 }).format(value / 1_000_000)}M`;
  }
  if (value >= 1_000) {
    return `${new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 1 }).format(value / 1_000)}K`;
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
}

function fmtRunway(months: number | null): string {
  if (months === null) return '—';
  if (months >= 999) return '∞ (profitable)';
  if (months >= 12) return `${(months / 12).toFixed(1)} yrs`;
  return `${months.toFixed(1)} mo`;
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const workspace = await getUserWorkspace();
  if (!workspace) redirect('/onboarding');

  const currency = workspace.base_currency ?? 'USD';

  // Fetch all four metrics in parallel using Supabase RPC functions.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rpc = (name: string, args: Record<string, unknown>) => (supabase as any).rpc(name, args);
  const [cashRes, burnRes, mrrRes, runwayRes, txnRes] = await Promise.all([
    rpc('get_cash_balance', { p_workspace_id: workspace.id }),
    rpc('get_net_burn', { p_workspace_id: workspace.id, p_days: 30 }),
    rpc('get_mrr', { p_workspace_id: workspace.id }),
    rpc('get_runway_months', { p_workspace_id: workspace.id }),
    rpc('get_recent_transactions', { p_workspace_id: workspace.id, p_limit: 10 }),
  ]);

  const cashBalance = Number(cashRes.data ?? 0);
  const netBurn = Number(burnRes.data ?? 0);
  const mrr = Number(mrrRes.data ?? 0);
  const runway = runwayRes.data !== null && runwayRes.data !== undefined ? Number(runwayRes.data) : null;
  const transactions = (txnRes.data ?? []) as {
    id: string;
    date: string;
    description: string;
    amount: number;
    currency: string;
    account_name: string;
  }[];

  const hasData = cashBalance > 0 || netBurn !== 0 || mrr > 0 || transactions.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{workspace.name}</h1>
          <p className="text-sm text-muted-foreground">
            {hasData ? 'Last 30 days' : 'Connect an integration to populate your numbers.'}
          </p>
        </div>
        {!hasData && (
          <Button asChild size="sm">
            <Link href="/settings/integrations">Upload CSV →</Link>
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Cash Balance"
          value={hasData ? fmtCurrency(cashBalance, currency) : '—'}
          sub={hasData ? 'Across all accounts' : 'No data yet'}
          icon={<Wallet className="h-4 w-4" />}
          trend="neutral"
        />
        <MetricCard
          label="Runway"
          value={hasData ? fmtRunway(runway) : '—'}
          sub={hasData ? (runway && runway >= 999 ? 'Cash-flow positive' : 'At current burn') : 'No data yet'}
          icon={<Timer className="h-4 w-4" />}
          trend={runway !== null && runway >= 6 ? 'up' : runway !== null && runway < 3 ? 'down' : 'neutral'}
        />
        <MetricCard
          label="Net Burn (30d)"
          value={hasData ? fmtCurrency(Math.abs(netBurn), currency) : '—'}
          sub={hasData ? (netBurn <= 0 ? '↑ Cash-flow positive' : '↓ Monthly net outflow') : 'No data yet'}
          icon={<TrendingDown className="h-4 w-4" />}
          trend={netBurn <= 0 ? 'up' : 'down'}
        />
        <MetricCard
          label="Revenue (30d)"
          value={hasData ? fmtCurrency(mrr, currency) : '—'}
          sub={hasData ? 'Last 30 days' : 'No data yet'}
          icon={<DollarSign className="h-4 w-4" />}
          trend={mrr > 0 ? 'up' : 'neutral'}
        />
      </div>

      <RecentTransactions transactions={transactions} />
    </div>
  );
}
