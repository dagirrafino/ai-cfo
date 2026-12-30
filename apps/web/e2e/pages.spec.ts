import AxeBuilder from '@axe-core/playwright';
import { expect, openExample, test } from './helpers';

const PAGES = [
  '/',
  '/privacy',
  '/start',
  '/dashboard',
  '/ask?q=How long will my money last?',
  '/transactions',
  '/cash-flow',
  '/pl',
  '/scenarios',
  '/decisions',
  '/brief',
  '/import',
  '/settings',
];

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });
    test.setTimeout(90_000);

    test('every page is accessible and fits the screen', async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await openExample(page);
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        if (path.startsWith('/ask')) await expect(page.getByText(/of runway/)).toBeVisible();
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        const found = violations.map(
          (v) =>
            `${path} ${v.id}: ${v.nodes
              .map((n) => n.target.join(' '))
              .slice(0, 4)
              .join(' | ')}`,
        );
        expect.soft(found).toEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect.soft(overflow, `${path} is wider than the screen`).toBeLessThanOrEqual(0);
      }
    });
  });
}
