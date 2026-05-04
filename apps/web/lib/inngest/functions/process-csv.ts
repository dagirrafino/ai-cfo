import { inngest } from '@/lib/inngest/client';

/**
 * process/csv-uploaded
 *
 * Triggered after a CSV upload record is created (status='done').
 * For now: snapshot metrics so the dashboard reflects the latest import.
 * Phase 2: enqueue AI categorisation for uncategorised transactions.
 */
export const processCsvUploaded = inngest.createFunction(
  { id: 'process-csv-uploaded', name: 'Process CSV Upload' },
  { event: 'csv/uploaded' },
  async ({ event, step, logger }) => {
    const { workspace_id, upload_id, imported_count } = event.data as {
      workspace_id: string;
      upload_id: string;
      imported_count: number;
    };

    logger.info('CSV upload received', { workspace_id, upload_id, imported_count });

    // Step 1: Log the import (dashboard metrics are computed on-demand via RPC)
    await step.run('log-import', async () => {
      logger.info('CSV import complete', {
        workspace_id,
        upload_id,
        imported_count,
        processed_at: new Date().toISOString(),
      });
      return { ok: true };
    });

    // Phase 2 hook: AI categorisation would go here
    // await step.run('categorise-transactions', ...)

    return { ok: true, workspace_id, upload_id };
  },
);
