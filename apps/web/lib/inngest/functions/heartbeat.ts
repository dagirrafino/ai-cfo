import { inngest } from '@/lib/inngest/client';

/**
 * Heartbeat: proves the Inngest <-> Next.js wiring is healthy.
 * Runs every 6 hours. Replace with real jobs as phases land.
 */
export const heartbeat = inngest.createFunction(
  { id: 'heartbeat', name: 'Heartbeat' },
  { cron: '0 */6 * * *' },
  async ({ step, logger }) => {
    await step.run('log-heartbeat', async () => {
      logger.info('AI CFO Inngest heartbeat', { at: new Date().toISOString() });
      return { ok: true };
    });
    return { ok: true };
  },
);
