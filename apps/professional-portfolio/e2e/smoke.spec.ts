import AxeBuilder from '@axe-core/playwright';
import { expectMainLandmarks, test } from '@career-hub/ui/e2e';
import { expect } from '@playwright/test';
import { routePaths } from '../src/app/routePaths';
import { publicRoutePaths } from './routeCoverage';

// Router navigations can lag on a loaded dev server; give URL assertions room.
const URL_TIMEOUT = { timeout: 15_000 } as const;

// Smoke runs against the committed snapshot fallback so results never depend
// on the live API or GitHub upstream being reachable.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

for (const route of publicRoutePaths) {
  test(`${route} renders and passes WCAG AA accessibility`, async ({
    page,
  }) => {
    await page.goto(route);

    await expectMainLandmarks(page);

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();

    expect(accessibilityScanResults.violations).toEqual([]);
  });
}

test('project details route renders a real project', async ({ page }) => {
  await page.goto(`${routePaths.projects}/sudoku-next`);

  await expect(page.locator('main')).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/sudoku-next/, URL_TIMEOUT);
});

test('keyboard tab order only lands on visible focusable elements', async ({
  page,
}) => {
  await page.goto('/');

  const focusStates: ({ tag: string; isVisible: boolean } | null)[] = [];

  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');

    focusStates.push(
      await page.evaluate(() => {
        const active = document.activeElement;
        if (!(active instanceof HTMLElement)) return null;
        const rect = active.getBoundingClientRect();
        const style = window.getComputedStyle(active);
        return {
          tag: active.tagName,
          isVisible:
            rect.width > 0 &&
            rect.height > 0 &&
            style.visibility !== 'hidden' &&
            style.display !== 'none',
        };
      }),
    );
  }

  const focused = focusStates.filter(
    (state): state is { tag: string; isVisible: boolean } => state !== null,
  );
  for (const state of focused) {
    expect(state.isVisible).toBe(true);
  }
  expect(new Set(focused.map((state) => state.tag)).size).toBeGreaterThan(1);
});

test('projects list navigates to project details', async ({ page }) => {
  await page.goto(routePaths.projects);
  // The list re-renders once when the API refresh resolves; wait for the
  // network to settle so the click doesn't hit a detached node.
  await page.waitForLoadState('networkidle');

  const firstProjectLink = page
    .locator(`main a[href^="${routePaths.projects}/"]`)
    .first();
  await expect(firstProjectLink).toBeVisible();
  await firstProjectLink.click();

  await expect(page).toHaveURL(/\/projects\/[a-z0-9-]+/, URL_TIMEOUT);
  await expect(page.locator('main')).toBeVisible();
});

test('project cards in the same row have equal heights', async ({ page }) => {
  await page.goto(routePaths.projects);
  await page.waitForLoadState('networkidle');

  const cards = await page.locator('main article').evaluateAll((articles) =>
    articles.map((article) => {
      const rect = article.getBoundingClientRect();
      return { top: Math.round(rect.top), height: rect.height };
    }),
  );

  expect(cards.length).toBeGreaterThan(1);
  const rows = new Map<number, number[]>();
  for (const card of cards) {
    const heights = rows.get(card.top) ?? [];
    heights.push(card.height);
    rows.set(card.top, heights);
  }
  for (const heights of rows.values()) {
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
  }
});
