import AxeBuilder from '@axe-core/playwright';
import { expectNoHorizontalOverflow, test } from '@career-hub/ui/e2e';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { routePaths } from '../src/app/routePaths';
import { LOCALE_STORAGE_KEY } from '../src/i18n/localeStorageKey';
import { LOCALES } from '../src/types/locale';

/** Unauthenticated route paths - this spec iterates the list for coverage. */
const publicRoutePaths = [
  routePaths.dashboard,
  routePaths.jobs,
  routePaths.applications,
  routePaths.portfolio,
  routePaths.skills,
  routePaths.facts,
  routePaths.apply,
  routePaths.settings,
  routePaths.ingestion,
] as const;

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'desktop-1280', width: 1280, height: 800 },
] as const;
async function setLocale(page: Page, locale: string) {
  await page.addInitScript(
    ({ key, value }: { key: string; value: string }) => {
      window.localStorage.setItem(key, value);
    },
    { key: LOCALE_STORAGE_KEY, value: locale },
  );
}

async function expectDashboard(page: Page, locale: string) {
  await setLocale(page, locale);
  await page.goto('/');
  await expect(page.locator('h1, h2').first()).toBeVisible({
    timeout: 20_000,
  });
}

test.describe('job-tracker smoke matrix', () => {
  for (const locale of LOCALES) {
    for (const viewport of VIEWPORTS) {
      test(`${locale} @ ${viewport.name}: dashboard renders without overflow`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await expectDashboard(page, locale);
        await expectNoHorizontalOverflow(page);
      });
    }
  }

  test('all primary routes render in pt-BR @ 360px without overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await setLocale(page, 'pt-BR');
    for (const route of publicRoutePaths) {
      await page.goto(route);
      await expect(page.locator('h1, h2, [role="alert"]').first()).toBeVisible({
        timeout: 20_000,
      });
      await expectNoHorizontalOverflow(page);
    }
  });

  test('WCAG 2.2 AA audit on dashboard (en + pt-BR)', async ({ page }) => {
    for (const locale of LOCALES) {
      await expectDashboard(page, locale);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations).toEqual([]);
    }
  });

  test('interactive elements meet 24px target size and 12px font floor', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');
    await expect(page.locator('h1, h2').first()).toBeVisible({
      timeout: 20_000,
    });

    const violations = await page.evaluate(() => {
      const smallTargets: string[] = [];
      const tinyText: string[] = [];

      for (const el of Array.from(
        document.querySelectorAll('a[href], button, [role="button"]'),
      )) {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (
          style.visibility === 'hidden' ||
          style.display === 'none' ||
          rect.width === 0 ||
          rect.height === 0
        ) {
          continue;
        }
        if (rect.width < 24 || rect.height < 24) {
          const label =
            el.getAttribute('aria-label') ??
            el.textContent?.trim().slice(0, 40) ??
            '';
          smallTargets.push(
            `${el.tagName.toLowerCase()} "${label}" ${Math.round(rect.width)}x${Math.round(rect.height)}`,
          );
        }
      }

      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      let node = walker.nextNode();
      while (node) {
        const parent = node.parentElement;
        const text = node.textContent?.trim() ?? '';
        if (parent && text && parent.checkVisibility()) {
          const size = parseFloat(getComputedStyle(parent).fontSize);
          if (size < 12) {
            const parentLabel = parent.getAttribute('aria-label');
            tinyText.push(
              `${parent.tagName.toLowerCase()}${parentLabel ? ` "${parentLabel}"` : ''} ${size}px "${text.slice(0, 30)}"`,
            );
          }
        }
        node = walker.nextNode();
      }
      return { smallTargets, tinyText };
    });

    expect(violations.smallTargets).toEqual([]);
    expect(violations.tinyText).toEqual([]);
  });
});
