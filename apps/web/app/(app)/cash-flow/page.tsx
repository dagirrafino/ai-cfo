import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Wallet } from 'lucide-react';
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

export const metadata: Metadata = { title: 'Cash Flow' };

function fmtCurrency(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(value));
}

function fmtMonth(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

type MonthRow = {
  month: string;
  inflow: number;
  outflow: number;
  net: number;
};

export default async function CashFlowPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const workspace = await getUserWorkspace();
  if (!workspace) redirect('/onboarding');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (supabase as any).rpc('get_monthly_cashflow', {
    p_workspace_id: workspace.id,
    p_months: 12,
  });

  const rows = (data ?? []) as MonthRow[];

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<Wallet className="h-8 w-8" />}
        title="No cash flow data yet"
        description="Upload a bank CSV to see your monthly inflows and outflows."
        action={
          <Button asChild size="sm">
            <Link href="/settings/integrations">Upload CSV →</Link>
          </Button>
        }
      />
    );
  }

  const maxInflow = Math.max(...rows.map((r) => r.inflow), 1);
  const currency = workspace.base_currency ?? 'USD';

  // Totals row
  const totals = rows.reduce(
    (acc, r) => ({
      inflow: acc.inflow + Number(r.inflow),
      outflow: acc.outflow + Number(r.outflow),
      net: acc.net + Number(r.net),
    }),
    { inflow: 0, outflow: 0, net: 0 },
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Cash Flow</h1>
          <p className="text-sm text-muted-foreground">Last 12 months · all accounts</p>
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
              <TableHead className="text-right">Inflows</TableHead>
              <TableHead className="text-right">Outflows</TableHead>
              <TableHead className="text-right">Net</TableHead>
              <TableHead className="w-32 hidden md:table-cell">Flow</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const inflow = Number(row.inflow);
              const outflow = Number(row.outflow);
              const net = Number(row.net);
              const barPct = Math.min(100, (inflow / maxInflow) * 100);
              const isPositive = net >= 0;

              return (
                <TableRow key={row.month}>
                  <TableCell className="font-medium whitespace-nowrap">
                    {fmtMonth(row.month)}
                  </TableCell>
                  <TableCell className="text-right text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{fmtCurrency(inflow, currency)}
                  </TableCell>
                  <TableCell className="text-right text-red-500 dark:text-red-400 tabular-nums">
                    -{fmtCurrency(Math.abs(outflow), currency)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={isPositive ? 'success' : 'destructive'} className="tabular-nums">
                      {isPositive ? '+' : ''}
                      {isPositive
                        ? fmtCurrency(net, currency)
                        : `-${fmtCurrency(Math.abs(net), currency)}`}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div className="flex items-center gap-1">
                      <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Totals summary */}
      <div className="grid grid-cols-3 gap-4 rounded-lg border bg-muted/40 p-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground">Total Inflows</p>
          <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            +{fmtCurrency(totals.inflow, currency)}
          </p>
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground">Total Outflows</p>
          <p className="text-sm font-semibold text-red-500 dark:text-red-400 tabular-nums">
            -{fmtCurrency(Math.abs(totals.outflow), currency)}
          </p>
        </div>
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted-foreground">Net Cash Flow</p>
          <p
            className={`text-sm font-semibold tabular-nums ${
              totals.net >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-500 dark:text-red-400'
            }`}
          >
            {totals.net >= 0 ? '+' : '-'}
            {fmtCurrency(Math.abs(totals.net), currency)}
          </p>
        </div>
      </div>
    </div>
  );
}
