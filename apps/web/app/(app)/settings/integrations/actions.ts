'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function createServerAccountIfNeeded(formData: FormData) {
  const supabase = await createClient();
  const workspaceId = String(formData.get('workspace_id') ?? '');
  if (!workspaceId) return;

  // Check if one already exists
  const { data: existing } = await supabase
    .from('accounts')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('is_active', true)
    .limit(1)
    .single();

  if (!existing) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any).from('accounts').insert({
      workspace_id: workspaceId,
      provider_account_id: `csv-default-${Date.now()}`,
      name: 'Bank Account (CSV)',
      type: 'checking',
      currency: 'USD',
      current_balance: 0,
      is_active: true,
    });
  }

  revalidatePath('/settings/integrations');
  redirect('/settings/integrations');
}
