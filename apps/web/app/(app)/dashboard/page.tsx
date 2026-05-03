import type { Metadata } from 'next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/empty-state';
import { Wallet } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Dashboard',
};

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Connect an integration to populate your numbers.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {METRIC_PLACEHOLDERS.map((m) => (
          <Card key={m.label}>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {m.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-numeric text-2xl font-bold text-muted-foreground">—</div>
              <p className="mt-1 text-xs text-muted-foreground">No data yet</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <EmptyState
        icon={<Wallet className="h-8 w-8" />}
        title="Connect your first integration"
        description="Once you connect Stripe or upload a CSV, your numbers populate within a minute."
      />
    </div>
  );
}

const METRIC_PLACEHOLDERS = [
  { label: 'Cash Balance' },
  { label: 'Runway' },
  { label: 'Net Burn (30d)' },
  { label: 'MRR' },
];
