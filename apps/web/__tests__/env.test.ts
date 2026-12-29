import { afterEach, expect, it, vi } from 'vitest';
import { getServerEnv } from '@/lib/env.server';

afterEach(() => vi.unstubAllEnvs());

it('uses the local services when the addresses are empty', () => {
  vi.stubEnv('LEDGER_SERVICE_URL', '');
  vi.stubEnv('AI_SERVICE_URL', '');
  expect(getServerEnv()).toMatchObject({
    LEDGER_SERVICE_URL: 'http://localhost:8001',
    AI_SERVICE_URL: 'http://localhost:8002',
  });
});

it('rejects an address that is not a URL', () => {
  vi.stubEnv('AI_SERVICE_URL', '"https://example.com"');
  expect(() => getServerEnv()).toThrow();
});
