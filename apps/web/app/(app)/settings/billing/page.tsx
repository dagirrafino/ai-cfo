import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { CreditCard } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Billing',
};

export default function BillingPage() {
  return (
    <EmptyState
      icon={<CreditCard className="h-8 w-8" />}
      title="Billing — wired in Phase 4"
      description="Stripe Customer Portal will manage your subscription here."
    />
  );
}
