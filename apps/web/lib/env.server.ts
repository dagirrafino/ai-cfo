import { z } from 'zod';

const serverEnvSchema = z.object({
  LEDGER_SERVICE_URL: z.string().url().default('http://localhost:8001'),
  AI_SERVICE_URL: z.string().url().default('http://localhost:8002'),
  INTERNAL_API_KEY: z.string().optional(),
});

/** Read on use, so a missing service only affects the routes that call it. */
export function getServerEnv() {
  // Empty strings count as unset.
  const env = Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, v || undefined]));
  return serverEnvSchema.parse(env);
}
