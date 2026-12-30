import { readFile } from 'node:fs/promises';
import {
  chooseFile,
  createCompany,
  expect,
  importStatement,
  openExample,
  STATEMENT,
  test,
} from './helpers';

test('the home page leads into the example', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Is anything unusual?' }).click();
  await expect(page.getByText(/may have charged you twice/)).toBeVisible();
  await page.getByRole('slider').fill('8000');
  await expect(page.getByText('$8,000 a month')).toBeVisible();
  await page.getByRole('link', { name: 'Try an example company' }).click();
  await expect(page.getByText("You're looking at an example company.")).toBeVisible();
});

test('without data every page leads to the start', async ({ page }) => {
  await page.goto('/transactions');
  await expect(page).toHaveURL(/start/);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Enter a name.')).toBeVisible();
});

test('addresses from the old version still work', async ({ page }) => {
  for (const [from, to] of [
    ['/pricing', '/'],
    ['/security', '/privacy'],
    ['/signup', '/start'],
    ['/login', '/start'],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(new RegExp(`${to}$`));
  }
});

test('importing a statement gives the right figures', async ({ page }) => {
  await createCompany(page);
  await chooseFile(page, STATEMENT);
  await expect(page.getByText('12 new transactions')).toBeVisible();
  await expect(page.getByText('$30,000')).toBeVisible();
  await expect(page.getByText('$42,000')).toBeVisible();
  await expect(page.getByLabel(/Use the balance in this file: \$28,000.00/)).toBeChecked();
  await page.getByRole('button', { name: 'Import 12 transactions' }).click();

  await expect(page).toHaveURL(/dashboard/);
  const main = page.getByRole('main');
  await expect(main.getByText('7 months', { exact: true })).toBeVisible();
  await expect(main.getByText('$28,000', { exact: true })).toBeVisible();
  await expect(main.getByText('$14,000', { exact: true }).first()).toBeVisible();

  // The same file again, with one new row, adds only that row.
  await page.goto('/import');
  await chooseFile(page, `${STATEMENT}\n2026-04-02,Refund,50.00,28050.00`);
  await expect(page.getByText('1 new transaction', { exact: true })).toBeVisible();
  await expect(page.getByText('12 rows skipped')).toBeVisible();
  await expect(page.getByText('The balance adds up')).toBeVisible();
});

test('files that cannot be read are explained', async ({ page }) => {
  await createCompany(page);
  await chooseFile(page, 'x', 'statement.xlsx');
  await expect(page.getByText('This is not a CSV file.')).toBeVisible();
  await chooseFile(page, '');
  await expect(page.getByText('This file has no rows in it.')).toBeVisible();
  await chooseFile(page, 'colour,size\nred,big');
  await expect(page.getByText('Choose which column holds the date')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nothing to import' })).toBeDisabled();
});

test('columns and the date order can be corrected', async ({ page }) => {
  await createCompany(page);
  await chooseFile(page, 'When,What,How much\n03/04/2026,Lunch,12.50\n05/06/2026,Dinner,30.00');
  await expect(page.getByText('from Apr 3, 2026 to Jun 5, 2026')).toBeVisible();
  await page.getByRole('button', { name: 'Month first' }).click();
  await expect(page.getByText('from Mar 4, 2026 to May 6, 2026')).toBeVisible();
  await page.getByText('Columns', { exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Description' })).toHaveValue('1');
  await page.getByRole('combobox', { name: 'Amount' }).selectOption('Not in this file');
  await expect(page.getByRole('button', { name: 'Nothing to import' })).toBeDisabled();
  await page.getByRole('combobox', { name: 'Amount' }).selectOption('How much');
  await page.getByText(/Swap money in and money out/).click();
  await expect(page.getByText('-$12.50')).toBeVisible();
  await page.getByLabel(/Balance at the end of/).fill('abc');
  await expect(page.getByText('Enter an amount, such as 12,500.00')).toBeVisible();
  await page.getByLabel(/Balance at the end of/).fill('1,000');
  await page.getByRole('button', { name: 'Import 2 transactions' }).click();
  await expect(page.getByText('$1,000', { exact: true })).toBeVisible();
});

test('transactions can be found, added, changed, deleted and brought back', async ({
  page,
  isMobile,
}) => {
  await importStatement(page);
  await page.goto('/transactions');
  await expect(page.getByText('12 transactions, together -$12,000.00')).toBeVisible();
  await page.getByLabel('Search transactions').fill('google');
  await expect(page.getByText('3 transactions, together -$6,000.00')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();

  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Enter a description')).toBeVisible();
  await page.getByLabel('Description').fill('Train ticket');
  await page.getByLabel('Amount').fill('45.50');
  await page.getByLabel('Date').fill('2026-03-15');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('13 transactions, together -$12,045.50')).toBeVisible();

  await page.getByRole('button', { name: /Edit Train ticket/ }).click();
  await page.getByLabel('Amount').fill('50');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('together -$12,050.00')).toBeVisible();

  await page.getByRole('button', { name: /Edit Train ticket/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('12 transactions, together')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('13 transactions, together')).toBeVisible();

  if (isMobile) return;
  await page.getByLabel('Category of Mystery shop 1').selectOption('Equipment');
  await page.getByRole('button', { name: 'Same for 2 more' }).click();
  await expect(page.getByText('Mystery Shop now always goes to Equipment')).toBeVisible();
  await expect(page.getByLabel('Category of Mystery shop 3')).toHaveValue('equipment');
  await page.goto('/settings');
  await expect(page.getByText('“Mystery Shop” goes to Equipment')).toBeVisible();
});

test('a transaction export opens in a spreadsheet', async ({ page }) => {
  await importStatement(page);
  await page.goto('/transactions?category=marketing');
  await expect(page.getByText('3 transactions')).toBeVisible();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export' }).click(),
  ]);
  const csv = await readFile(await file.path(), 'utf8');
  expect(csv).toContain('2026-01-20,Google Ads,-2000,Marketing');
  expect(csv.trim().split('\r\n')).toHaveLength(4);
});

test('profit and cash flow add up', async ({ page }) => {
  await importStatement(page);
  await page.goto('/pl');
  const total = page.getByRole('row', { name: /^Net profit/ });
  await expect(total.getByRole('cell').last()).toHaveText('-$12,000');
  await page.goto('/cash-flow');
  await expect(page.getByRole('row', { name: /Feb 2026/ })).toContainText('$32,000');
});

test('scenarios change the runway and are kept', async ({ page }) => {
  await importStatement(page);
  await page.goto('/scenarios');
  await page.getByRole('button', { name: 'Hire someone' }).click();
  await page.getByLabel('Name of this scenario').fill('First designer');
  await page.getByLabel('Amount', { exact: true }).fill('3,000');
  await page.getByLabel('Starts in').selectOption({ index: 0 });
  // 28,000 divided by a loss of 7,000 a month
  await expect(page.getByText('4 months', { exact: true })).toBeVisible();
  await expect(page.getByText('3 months shorter than now')).toBeVisible();
  // Leaving right after typing must not lose anything.
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/scenarios');
  await expect(page.getByLabel('Name of this scenario')).toHaveValue('First designer');
  await expect(page.getByText('4 months', { exact: true })).toBeVisible();
});

test('a decision is compared with what happened', async ({ page }) => {
  await importStatement(page);
  await page.goto('/decisions');
  await page.getByRole('button', { name: 'New decision' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Say what you decided')).toBeVisible();
  await page.getByLabel('What did you decide?').fill('Raise the price');
  await page.getByLabel('Amount per month').fill('2,000');
  await page.getByLabel('Decided on').fill('2026-02-10');
  await page.getByLabel('Review on').fill('2026-04-01');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Worse than expected.')).toBeVisible();
  await page.getByLabel('What did you learn?').fill('Too few customers saw it');
  await page.getByRole('button', { name: 'Close review' }).click();
  await expect(page.getByText('What you learned:')).toBeVisible();
});

test('questions are answered with a link to the transactions', async ({ page }) => {
  await importStatement(page);
  await page.goto('/ask');
  await page.getByLabel('Your question').fill('How much did I spend on marketing in February?');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/You spent \$2,000 on marketing in February 2026/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/You spent \$2,000 on marketing/)).toBeVisible();
  await page.getByRole('link', { name: '1 payment' }).click();
  await expect(page.getByText('1 transaction, together -$2,000.00')).toBeVisible();
});

test('a language model answer is checked before it is shown', async ({ page }) => {
  await importStatement(page);
  let final = 'In February you spent **$14,000**.';
  const calls: { headers: Record<string, string>; body: { messages: unknown[] } }[] = [];
  await page.route('https://api.anthropic.com/v1/messages', async (route) => {
    const body = route.request().postDataJSON();
    calls.push({ headers: route.request().headers(), body });
    const isFirst =
      calls.length % 2 === 1 && !JSON.stringify(body.messages.at(-1)).includes('tool_result');
    await route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: isFirst
        ? {
            stop_reason: 'tool_use',
            content: [
              {
                type: 'tool_use',
                id: 't',
                name: 'get_period',
                input: { start: '2026-02-01', end: '2026-02-28' },
              },
            ],
          }
        : { stop_reason: 'end_turn', content: [{ type: 'text', text: final }] },
    });
  });
  await page.goto('/settings');
  await page.getByLabel('Anthropic API key').fill('test-value');
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByText('A key is stored in this browser.')).toBeVisible();

  await page.goto('/ask');
  await page.getByLabel('Your question').fill('Tell me about February');
  await page.keyboard.press('Enter');
  await expect(page.getByText('In February you spent $14,000.')).toBeVisible();
  expect(calls[0]?.headers['x-api-key']).toBe('test-value');
  expect(JSON.stringify(calls[0]?.body)).not.toContain('Mystery shop');

  final = 'In February you spent **$99,999**.';
  await page.getByLabel('Your question').fill('And what were my costs last month?');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/could not be traced to your data.*built-in answer/)).toBeVisible();
  await expect(page.getByText('$99,999')).toHaveCount(0);

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Remove the key' }).click();
  await expect(page.getByLabel('Anthropic API key')).toBeVisible();
});

test('a backup brings everything back after deleting', async ({ page }) => {
  await importStatement(page);
  await page.goto('/settings');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download a backup' }).click(),
  ]);
  const path = await file.path();
  await expect(page.getByText(/Last backup:/)).toBeVisible();

  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete all data' }).click();
  await expect(page).toHaveURL(/start/);

  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText(/backup can't be read|not an AI CFO backup/)).toBeVisible();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: await readFile(path) });
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('main').getByText('7 months', { exact: true })).toBeVisible();
});

test('the example never replaces real data', async ({ page }) => {
  await importStatement(page);
  await page.goto('/start?example');
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('heading', { name: 'Test Company' })).toBeVisible();
});

test('an imported file can be removed and brought back', async ({ page }) => {
  await importStatement(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('12 transactions removed')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('statement.csv')).toBeVisible();
});

test('two tabs stay in step', async ({ page, context }) => {
  await importStatement(page);
  const second = await context.newPage();
  await second.goto('/transactions');
  await expect(second.getByText('12 transactions')).toBeVisible();
  await page.goto('/transactions');
  await page.getByRole('button', { name: /Edit Mystery shop 1/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(second.getByText('11 transactions')).toBeVisible();
});

test('search opens pages and asks questions', async ({ page }) => {
  await openExample(page);
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Search or ask' }).fill('profit');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/pl/);
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Search or ask' }).fill('Who are my biggest customers?');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/brings in the most/)).toBeVisible();
});

test('the weekly brief can be copied', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'The clipboard cannot be read back here');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openExample(page);
  await page.goto('/brief');
  await page.getByRole('button', { name: 'Copy as text' }).click();
  await expect(page.getByText(/^Copied/)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /Bank balance: \$51,843[\s\S]*Runway:/,
  );
});
