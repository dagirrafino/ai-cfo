import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { Plug } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Integrations',
};

export default function IntegrationsPage() {
  return (
    <EmptyState
      icon={<Plug className="h-8 w-8" />}
      title="No integrations connected yet"
      description="Stripe + CSV upload arrive in Phase 1. QBO + Xero in Phase 4."
    />
  );
}
