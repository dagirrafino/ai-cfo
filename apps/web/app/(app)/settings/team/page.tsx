import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { Users } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Team',
};

export default function TeamPage() {
  return (
    <EmptyState
      icon={<Users className="h-8 w-8" />}
      title="Invite teammates (planned)"
      description="Add co-founders or accountants as viewers or admins."
    />
  );
}
