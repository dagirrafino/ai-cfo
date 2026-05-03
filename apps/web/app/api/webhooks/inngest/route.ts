import { serve } from 'inngest/next';
import { inngest } from '@/lib/inngest/client';
import { heartbeat } from '@/lib/inngest/functions/heartbeat';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [heartbeat],
});
