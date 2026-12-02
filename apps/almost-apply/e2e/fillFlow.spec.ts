import type { Page } from '@playwright/test';
import { SOLIDES_SLOTS } from './fixtures/applyRunData';
import { expect, readActiveFill, test } from './fixtures/extension';
import { installFillFixtures, waitForLastReport } from './fixtures/fillSession';
import {
  buildSolidesWizardHtml,
  SOLIDES_STEPS,
  SOLIDES_WIZARD_URL,
} from './fixtures/solidesWizard';

const FIELD_IDS = [
  'full-name',
  'email',
  'phone',
  'city',
  'linkedin',
  'github',
  'website',
  'salary',
  'pronouns',
  'work-auth',
  'observacoes',
] as const;

async function readFieldValues(page: Page): Promise<Record<string, string>> {
  return page.evaluate(
    (ids) => {
      const values: Record<string, string> = {};
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el instanceof HTMLInputElement && el.type === 'checkbox') {
          values[id] = el.checked ? 'checked' : 'unchecked';
        } else if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement ||
          el instanceof HTMLSelectElement
        ) {
          values[id] = el.value;
        } else {
          values[id] = '';
        }
      }
      return values;
    },
    [...FIELD_IDS],
  );
}

test.describe('almost-apply fill flow', () => {
  test('popup claim drives a full multi-page wizard fill and reports done', async ({
    extensionContext,
    serviceWorker,
    extensionId,
  }) => {
    const { api } = await installFillFixtures(
      extensionContext,
      serviceWorker,
      () => buildSolidesWizardHtml(SOLIDES_STEPS),
    );

    const popup = await extensionContext.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(
      popup.getByRole('button', { name: 'Start fill' }),
    ).toBeVisible();

    const [wizardPage] = await Promise.all([
      extensionContext.waitForEvent('page'),
      popup.getByRole('button', { name: 'Start fill' }).click(),
    ]);
    // tabs.create's navigation is browser-initiated (NOTFOUND via
    // host-resolver-rules); re-navigate through Playwright so the route
    // fixture serves the wizard DOM.
    await wizardPage.goto(SOLIDES_WIZARD_URL);
    await wizardPage.waitForLoadState();

    // The driver walks pages with ~1s settle delays; allow generous headroom.
    const report = await waitForLastReport(api, (r) => r.done === true, 60_000);
    expect(report?.pageCount).toBe(SOLIDES_STEPS.length);
    expect(report?.filled.map((f) => f.key)).toEqual(
      expect.arrayContaining([
        'full-name',
        'email',
        'phone',
        'city',
        'linkedin',
        'github',
        'website',
        'salary',
        'pronouns',
        'work-auth',
        'observacoes',
      ]),
    );
    // The unmatched "Sim" radio option is reported honestly, not silently.
    expect(report?.missed.length).toBeGreaterThan(0);

    // Values persist in the DOM across the hidden earlier steps.
    const values = await readFieldValues(wizardPage);
    expect(values['full-name']).toBe(SOLIDES_SLOTS.full_name);
    expect(values.email).toBe(SOLIDES_SLOTS.email);
    expect(values.phone).toBe(SOLIDES_SLOTS.phone);
    expect(values.city).toBe(SOLIDES_SLOTS.location);
    expect(values.linkedin).toBe(SOLIDES_SLOTS.linkedin);
    expect(values.github).toBe(SOLIDES_SLOTS.github);
    expect(values.website).toBe(SOLIDES_SLOTS.website);
    expect(values.salary).toBe('R$ 15.000');
    expect(values.pronouns).toBe('ele/dele');
    expect(values['work-auth']).toBe('checked');
    expect(values.observacoes).toBe('Disponível para início imediato.');

    // The submit control was never clicked.
    expect(
      await wizardPage.evaluate(() =>
        document.body.getAttribute('data-submit-clicked'),
      ),
    ).toBeNull();

    // A done report clears the active fill from session storage.
    await expect
      .poll(async () => (await readActiveFill(serviceWorker)) === null)
      .toBe(true);
  });
});
