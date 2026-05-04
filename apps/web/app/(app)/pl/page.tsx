import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { TrendingUp } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getUserWorkspace } from '@/lib/actions/workspace';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export const metadata: Metadata = { title: 'P&L' };

function fmtCurrency(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(value));
}

function fmtPct(value: number): string {
  return `${value >= 0 ? '' : '-'}${Math.abs(value).toFixed(1)}%`;
}

function fmtMonth(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

type PnlRow = {
  month: string;
  revenue: number;
  expenses: number;
  net_income: number;
};

export default async function PnLPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const workspace = await getUserWorkspace();
  if (!workspace) redirect('/onboarding');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabase as any).rpc('get_monthly_pnl', {
    p_workspace_id: workspace.id,
    p_months: 12,
  });

  const rows = (data ?? []) as PnlRow[];

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<TrendingUp className="h-8 w-8" />}
        title="No P&L data yet"
        description="Upload a bank CSV to see your monthly revenue, expenses, and net income."
        action={
          <Button asChild size="sm">
            <Link href="/settings/integrations">Upload CSV →</Link>
          </Button>
        }
      />
    );
  }

  const currency = workspace.base_currency ?? 'USD';

  // Totals
  const totals = rows.reduce(
    (acc, r) => ({
      revenue: acc.revenue + Number(r.revenue),
      expenses: acc.expenses + Number(r.expenses),
      net_income: acc.net_income + Number(r.net_income),
    }),
    { revenue: 0, expenses: 0, net_income: 0 },
  );
  const totalMargin =
    totals.revenue > 0 ? (totals.net_income / totals.revenue) * 100 : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Profit & Loss</h1>
          <p className="text-sm text-muted-foreground">
            Last 12 months · transfers excluded
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/settings/integrations">Import more</Link>
        </Button>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">Expenses</TableHead>
              <TableHead className="text-right">Net Income</TableHead>
              <TableHead className="text-right hidden md:table-cell">Margin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const revenue = Number(row.revenue);
              const expenses = Number(row.expenses);
              const net = Number(row.net_income);
              const margin = revenue > 0 ? (net / revenue) * 100 : 0;
              const isProfit = net >= 0;

              return (
                <TableRow key={row.month}>
                  <TableCell className="font-medium whitespace-nowrap">
                    {fmtMonth(row.month)}
                  </TableCell>
                  <TableCell className="text-right text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {fmtCurrency(revenue, currency)}
                  </TableCell>
                  <TableCell className="text-right text-red-500 dark:text-red-400 tabular-nums">
                    {fmtCurrency(Math.abs(expenses), currency)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={isProfit ? 'success' : 'destructive'}
                      className="tabular-nums"
                    >
                      {isProfit ? '+' : '-'}
                      {fmtCurrency(Math.abs(net), currency)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right hidden md:table-cell">
                    <span
                      className={`text-xs font-medium tabular-nums ${
                        margin >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-500 dark:text-red-400'
                      }`}
                    >
                      {fmtPct(margin)}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Totals summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 rounded-lg border bg-muted/40 p-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground">Total Revenue</p>
          <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {fmtCurrency(totals.revenue, currency)}
          </p>
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground">Total Expenses</p>
          <p className="text-sm font-semibold text-red-500 dark:text-red-400 tabular-nums">
            {fmtCurrency(Math.abs(totals.expenses), currency)}
          </p>
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground">Net Income</p>
          <p
            className={`text-sm font-semibold tabular-nums ${
              totals.net_income >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-500 dark:text-red-400'
            }`}
          >
            {totals.net_income >= 0 ? '+' : '-'}
            {fmtCurrency(Math.abs(totals.net_income), currency)}
          </p>
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground">Avg Net Margin</p>
          <p
            className={`text-sm font-semibold tabular-nums ${
              totalMargin >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-500 dark:text-red-400'
            }`}
          >
            {fmtPct(totalMargin)}
          </p>
        </div>
      </div>
    </div>
  );
}
