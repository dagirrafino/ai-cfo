'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export interface WorkspaceRow {
  id: string;
  name: string;
  slug: string;
  base_currency: string;
  vertical: string | null;
  plan: string;
  trial_ends_at: string | null;
}

/** Return the first workspace for the current user, or null. */
export async function getUserWorkspace(): Promise<WorkspaceRow | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('workspace_members')
    .select('workspace_id, workspaces(*)')
    .eq('user_id', user.id)
    .not('accepted_at', 'is', null)
    .order('workspace_id')
    .limit(1)
    .single();

  if (!data) return null;
  // @ts-expect-error - nested select type
  return data.workspaces as WorkspaceRow;
}

/** Create a workspace and auto-join the current user as owner. */
export async function createWorkspace(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const name = String(formData.get('name') ?? '').trim();
  const currency = String(formData.get('currency') ?? 'USD').toUpperCase();
  const vertical = formData.get('vertical') as string | null;

  if (!name) throw new Error('Workspace name is required');

  // Build a URL-safe slug from the name
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: workspace, error } = await (supabase as any)
    .from('workspaces')
    .insert({
      name,
      slug: `${slug}-${Math.random().toString(36).slice(2, 7)}`,
      owner_id: user.id,
      base_currency: currency,
      vertical: vertical || null,
      trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  revalidatePath('/dashboard');
  return workspace;
}
