import type { Metadata } from 'next';
import { EmptyState } from '@/components/shared/empty-state';
import { AlertTriangle } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Danger zone',
};

export default function DangerZonePage() {
  return (
    <EmptyState
      icon={<AlertTriangle className="h-8 w-8" />}
      title="Data export and account deletion (planned)"
      description="Download your data or permanently delete your account."
    />
  );
}
