import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { Receipt } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Transactions',
};

export default function TransactionsPage() {
  return (
    <EmptyState
      icon={<Receipt className="h-8 w-8" />}
      title="No transactions yet"
      description="Connect Stripe or upload a CSV to see transactions here."
    />
  );
}
