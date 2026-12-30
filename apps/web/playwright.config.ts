import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 3200);
// Set PLAYWRIGHT_CHANNEL=msedge or chrome to use an installed browser.
const channel = process.env.PLAYWRIGHT_CHANNEL;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    channel,
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1360, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel } },
    // Safari's engine, which has to be installed first.
    ...(process.env.CI
      ? [{ name: 'iphone', use: { ...devices['iPhone 15'], channel: undefined } }]
      : []),
  ],
  webServer: {
    command: `pnpm exec next start -p ${port}`,
    port,
    reuseExistingServer: !process.env.CI,
  },
});
