import { type Page, test as base, expect } from '@playwright/test';

/** Fails a test on any browser error and on any connection to another host. */
export const test = base.extend<{ watch: void }>({
  watch: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('console', (m) => {
        // Safari reports a preload that was cancelled by leaving the page.
        const isCancelled = m.text().startsWith('Failed to fetch RSC payload');
        if (m.type() === 'error' && !isCancelled) problems.push(m.text());
      });
      page.on('request', (r) => {
        const url = new URL(r.url());
        const isLocal = url.origin === baseURL || ['data:', 'blob:'].includes(url.protocol);
        if (!isLocal && url.host !== 'api.anthropic.com') problems.push(`Request to ${url.host}`);
      });
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function openExample(page: Page) {
  await page.goto('/start?example');
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('heading', { name: 'Fernway (example)' })).toBeVisible();
}

/** Three full months: 10,000 in and 14,000 out each month, 28,000 left. */
export const STATEMENT = [
  'Date,Description,Amount,Balance',
  ...['01', '02', '03'].flatMap((m, i) => {
    const start = 40_000 - i * 4_000;
    return [
      `2026-${m}-01,Northwind invoice ${i + 1},10000.00,${start + 10_000}.00`,
      `2026-${m}-10,Payroll,-11000.00,${start - 1_000}.00`,
      `2026-${m}-20,Google Ads,-2000.00,${start - 3_000}.00`,
      `2026-${m}-28,Mystery shop ${i + 1},-1000.00,${start - 4_000}.00`,
    ];
  }),
].join('\n');

export async function createCompany(page: Page, name = 'Test Company') {
  await page.goto('/start');
  await page.getByLabel('Company name').fill(name);
  await page.getByLabel('Currency').selectOption('USD');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Import a statement' })).toBeVisible();
}

export const chooseFile = (page: Page, content: string, name = 'statement.csv') =>
  page
    .locator('input[type=file]')
    .setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(content) });

export async function importStatement(page: Page) {
  await createCompany(page);
  await chooseFile(page, STATEMENT);
  await page.getByRole('button', { name: 'Import 12 transactions' }).click();
  await expect(page).toHaveURL(/dashboard/);
}
