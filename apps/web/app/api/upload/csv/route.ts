/**
 * POST /api/upload/csv
 *
 * Receives a multipart form from the browser, creates a csv_upload record,
 * then forwards the file to the ledger service for parsing and insertion.
 *
 * If the ledger service is unavailable (local dev without Python running)
 * the upload record is created with status='error' and the user gets a clear
 * message to start the ledger service.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ledgerClient } from '@/lib/ledger-client';
import { inngest } from '@/lib/inngest/client';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  const workspaceId = formData.get('workspace_id') as string | null;
  const accountId = formData.get('account_id') as string | null;
  const currency = (formData.get('currency') as string | null) ?? 'USD';

  if (!file || !workspaceId || !accountId) {
    return NextResponse.json(
      { error: 'file, workspace_id, and account_id are required' },
      { status: 400 },
    );
  }

  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: 'File exceeds 10 MB limit' }, { status: 413 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  // Create the upload record
  const { data: upload, error: uploadError } = await db
    .from('csv_uploads')
    .insert({
      workspace_id: workspaceId,
      account_id: accountId,
      uploaded_by: user.id,
      file_name: file.name,
      file_size: file.size,
      status: 'pending',
    })
    .select()
    .single();

  if (uploadError || !upload) {
    return NextResponse.json({ error: 'Failed to create upload record' }, { status: 500 });
  }

  // Forward to ledger service
  const ledgerForm = new FormData();
  ledgerForm.append('workspace_id', workspaceId);
  ledgerForm.append('account_id', accountId);
  ledgerForm.append('upload_id', upload.id);
  ledgerForm.append('currency', currency);
  ledgerForm.append('file', file, file.name);

  const result = await ledgerClient.ingestCsv(ledgerForm);

  if (!result) {
    // Ledger service unavailable — mark upload as error
    await db
      .from('csv_uploads')
      .update({ status: 'error', error_detail: 'Ledger service unavailable' })
      .eq('id', upload.id);

    return NextResponse.json(
      {
        error:
          'Ledger service is not running. Start it with: cd services/ledger && uvicorn app.main:app --port 8001',
      },
      { status: 503 },
    );
  }

  // Fire Inngest event so background jobs (Phase 2: AI categorisation) can react
  await inngest.send({
    name: 'csv/uploaded',
    data: {
      workspace_id: workspaceId,
      upload_id: upload.id,
      imported_count: result.imported ?? 0,
    },
  });

  return NextResponse.json({ ...result, upload_id: upload.id });
}
