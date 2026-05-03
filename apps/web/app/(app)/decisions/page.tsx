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
      title="Decision Journal — coming in Phase 3"
      description="Log financial decisions with expected outcomes; the AI auto-reviews them at your chosen review date."
    />
  );
}
