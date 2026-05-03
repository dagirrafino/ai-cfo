import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { Wallet } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Cash Flow',
};

export default function CashFlowPage() {
  return (
    <EmptyState
      icon={<Wallet className="h-8 w-8" />}
      title="Cash Flow — coming in Phase 1"
      description="Once integrations are connected, this view will show your inflows and outflows."
    />
  );
}
