import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { GitBranch } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Scenarios',
};

export default function ScenariosPage() {
  return (
    <EmptyState
      icon={<GitBranch className="h-8 w-8" />}
      title="Scenario modeling (planned)"
      description="Model hires, pricing changes, and cost cuts with runway impact."
    />
  );
}
