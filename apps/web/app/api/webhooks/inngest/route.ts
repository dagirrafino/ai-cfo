import { serve } from 'inngest/next';
import { inngest } from '@/lib/inngest/client';
import { heartbeat } from '@/lib/inngest/functions/heartbeat';
import { processCsvUploaded } from '@/lib/inngest/functions/process-csv';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [heartbeat, processCsvUploaded],
});
