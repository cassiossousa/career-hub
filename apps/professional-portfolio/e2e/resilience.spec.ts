import { test } from '@career-hub/ui/e2e';
import { expect, type Page } from '@playwright/test';
import { publicRoutePaths } from '../src/app/routePaths';
import { LOCALE_STORAGE_KEY } from '../src/i18n/localeStorageKey';

// Router navigations can lag on a loaded dev server; give URL assertions room.
const URL_TIMEOUT = { timeout: 15_000 } as const;

async function applyLocale(page: Page, locale: string | undefined) {
  if (locale === undefined) return;
  await page.addInitScript(
    ({ key, lang }: { key: string; lang: string }) => {
      localStorage.setItem(key, lang);
    },
    { key: LOCALE_STORAGE_KEY, lang: locale },
  );
}

test.describe('resilience: storage, network, and viewport faults', () => {
  test('app renders when localStorage is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Storage.prototype, 'getItem', {
        value: () => {
          throw new Error('Storage disabled');
        },
      });
      Object.defineProperty(Storage.prototype, 'setItem', {
        value: () => {
          throw new Error('Storage disabled');
        },
      });
    });

    await page.goto('/');

    await expect(page.locator('main')).toBeVisible();
  });

  test('invalid stored locale falls back to English', async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, 'klingon');
    }, LOCALE_STORAGE_KEY);

    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'Senior Software Engineer' }),
    ).toBeVisible();
  });

  test('renders API content when the portfolio endpoints respond', async ({
    page,
  }) => {
    await page.route('**/api/portfolio/site', (route) =>
      route.fulfill({
        json: {
          documents: {
            en: {
              basics: {
                fullName: 'API Fixture Person',
                headline: 'API Headline',
                links: [],
              },
              summary: 'API summary.',
              summarySkills: [],
              experience: [],
              skillGroups: [],
              languages: [],
            },
          },
        },
      }),
    );
    await page.route('**/api/github/projects', (route) =>
      route.fulfill({ json: { projects: [] } }),
    );

    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'API Fixture Person' }),
    ).toBeVisible();
  });

  test('renders snapshot content when the API is unreachable', async ({
    page,
  }) => {
    await page.route('**/api/portfolio/site', (route) => route.abort());
    await page.route('**/api/github/projects', (route) => route.abort());

    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'Cássio dos Santos Sousa' }),
    ).toBeVisible();
  });

  test('client-side navigation works while offline', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await expect(page.locator('main')).toBeVisible();

    await context.setOffline(true);
    await page.getByRole('link', { name: 'Projects' }).first().click();

    await expect(page).toHaveURL(/\/projects/, URL_TIMEOUT);
    await expect(page.locator('main')).toBeVisible();
  });

  for (const locale of [undefined, 'pt-BR'] as const) {
    for (const route of publicRoutePaths) {
      test(`no horizontal overflow${locale ? ` in ${locale}` : ''} at 360px on ${route}`, async ({
        page,
      }) => {
        await applyLocale(page, locale);
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto(route);

        await expect(page.locator('main')).toBeVisible();

        const hasOverflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        expect(hasOverflow).toBe(false);
      });
    }
  }
});
