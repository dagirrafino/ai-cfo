import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { ClipboardCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Decisions',
};

export default function DecisionsPage() {
  return (
    <EmptyState
      icon={<ClipboardCheck className="h-8 w-8" />}
      title="Decision journal (planned)"
      description="Record a financial decision with the outcome you expect, then review it on a date you choose."
    />
  );
}
