import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CheckCircle2, FileSpreadsheet, Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getUserWorkspace } from '@/lib/actions/workspace';
import { CsvUpload } from '@/components/shared/csv-upload';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { createServerAccountIfNeeded } from './actions';

export const metadata: Metadata = { title: 'Integrations' };

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ onboarding?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const workspace = await getUserWorkspace();
  if (!workspace) redirect('/onboarding');

  // Get or create a default CSV account for this workspace
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  const { data: accounts } = await db
    .from('accounts')
    .select('id, name, type, current_balance')
    .eq('workspace_id', workspace.id)
    .eq('is_active', true)
    .order('created_at')
    .limit(1);

  const defaultAccount = (accounts?.[0] ?? null) as { id: string; name: string; current_balance: number | null } | null;

  // Get upload history
  const { data: uploads } = await db
    .from('csv_uploads')
    .select('id, file_name, imported_count, date_from, date_to, status, created_at')
    .eq('workspace_id', workspace.id)
    .order('created_at', { ascending: false })
    .limit(5);

  type UploadRow = { id: string; file_name: string; imported_count: number | null; date_from: string | null; date_to: string | null; status: string; };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Integrations</h1>
        <p className="text-sm text-muted-foreground">
          Connect your financial data sources.
        </p>
      </div>

      {params.onboarding === '1' && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-4">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <p className="text-sm text-emerald-800 dark:text-emerald-300">
            Workspace created! Upload your first CSV to populate your dashboard.
          </p>
        </div>
      )}

      {/* CSV Upload */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              <CardTitle>Bank CSV</CardTitle>
            </div>
            <Badge variant="success">Active</Badge>
          </div>
          <CardDescription>
            Export a CSV from your bank and upload it here. We auto-detect most formats.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <AccountSetup workspaceId={workspace.id} defaultAccount={defaultAccount} />
        </CardContent>
      </Card>

      {/* Stripe — coming soon */}
      <Card className="opacity-60">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5" />
              <CardTitle>Stripe</CardTitle>
            </div>
            <Badge variant="secondary">Coming in Phase 1b</Badge>
          </div>
          <CardDescription>
            Connect Stripe to automatically sync revenue, refunds, and payouts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button disabled variant="outline" size="sm">Connect Stripe</Button>
        </CardContent>
      </Card>

      {/* Upload history */}
      {uploads && uploads.length > 0 && (
        <div>
          <h2 className="text-sm font-medium text-muted-foreground mb-3">Upload history</h2>
          <div className="flex flex-col gap-2">
            {(uploads as UploadRow[]).map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm">
                <span className="font-medium truncate max-w-[240px]">{u.file_name}</span>
                <div className="flex items-center gap-3 text-muted-foreground text-xs">
                  {u.imported_count != null && <span>{u.imported_count} txns</span>}
                  {u.date_from && u.date_to && (
                    <span>{u.date_from.slice(0, 7)} → {u.date_to.slice(0, 7)}</span>
                  )}
                  <Badge variant={u.status === 'done' ? 'success' : u.status === 'error' ? 'destructive' : 'secondary'}>
                    {u.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Sub-component: handles account creation + renders CsvUpload
async function AccountSetup({
  workspaceId,
  defaultAccount,
}: {
  workspaceId: string;
  defaultAccount: { id: string; name: string; current_balance: number | null } | null;
}) {
  if (!defaultAccount) {
    // Create a default account via server action
    return (
      <form action={createServerAccountIfNeeded}>
        <input type="hidden" name="workspace_id" value={workspaceId} />
        <Button type="submit" variant="outline" size="sm">
          Set up account to start importing
        </Button>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Importing into: <span className="font-medium text-foreground">{defaultAccount.name}</span>
        {defaultAccount.current_balance != null && (
          <span> · Balance: {defaultAccount.current_balance}</span>
        )}
      </p>
      <CsvUpload workspaceId={workspaceId} accountId={defaultAccount.id} />
    </div>
  );
}
