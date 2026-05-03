import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { TrendingUp } from 'lucide-react';

export const metadata: Metadata = {
  title: 'P&L',
};

export default function PnLPage() {
  return (
    <EmptyState
      icon={<TrendingUp className="h-8 w-8" />}
      title="Profit & Loss — coming in Phase 1"
      description="Once the ledger is wired, your P&L will compose from your synced data."
    />
  );
}
