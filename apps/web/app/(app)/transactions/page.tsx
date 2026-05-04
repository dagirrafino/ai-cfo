import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getUserWorkspace } from '@/lib/actions/workspace';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { Receipt } from 'lucide-react';

export const metadata: Metadata = { title: 'Transactions' };

// Rows per page
const PAGE_SIZE = 50;

function fmtCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Math.abs(amount));
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? 1));

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const workspace = await getUserWorkspace();
  if (!workspace) redirect('/onboarding');

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  type TxnRow = {
    id: string;
    date: string;
    description: string | null;
    merchant: string | null;
    amount: number;
    currency: string;
    is_transfer: boolean | null;
    is_pending: boolean | null;
    accounts: { name: string } | null;
  };

  const { data: txnData, count } = await db
    .from('transactions')
    .select(
      `id, date, description, merchant, amount, currency, is_transfer, is_pending,
       accounts(name)`,
      { count: 'exact' },
    )
    .eq('workspace_id', workspace.id)
    .order('date', { ascending: false })
    .range(from, to);

  const transactions = (txnData ?? []) as TxnRow[];
  const totalPages = Math.ceil((count ?? 0) / PAGE_SIZE);

  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={<Receipt className="h-8 w-8" />}
        title="No transactions yet"
        description="Upload a CSV from Settings → Integrations to see transactions here."
        action={
          <Button asChild size="sm">
            <Link href="/settings/integrations">Upload CSV →</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Transactions</h1>
          <p className="text-sm text-muted-foreground">
            {count?.toLocaleString()} total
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
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Account</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((txn) => {
              const accountName = txn.accounts?.name ?? '—';
              return (
                <TableRow key={txn.id}>
                  <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                    {new Date(txn.date).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium truncate max-w-[280px]">
                        {txn.description ?? txn.merchant ?? '—'}
                      </span>
                      {txn.is_transfer && (
                        <span className="text-xs text-muted-foreground">Transfer</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{accountName}</TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={txn.amount >= 0 ? 'success' : 'outline'}
                      className="font-numeric"
                    >
                      {txn.amount >= 0 ? '+' : '-'}
                      {fmtCurrency(txn.amount, txn.currency)}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/transactions?page=${page - 1}`}>Previous</Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/transactions?page=${page + 1}`}>Next</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
