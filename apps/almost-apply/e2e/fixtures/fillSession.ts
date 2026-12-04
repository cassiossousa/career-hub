import {
  type BrowserContext,
  expect,
  type Page,
  type Worker,
} from '@playwright/test';
import type { ActiveFill } from '../../src/api/activeFill';
import type {
  ApplyFillPlan,
  ApplyRun,
  FillReportPayload,
} from '../../src/api/types';
import { makeApplyRun, makeFillPlan } from './applyRunData';
import { seedActiveFill, seedBoundaries, seedSettings } from './extension';
import { FAKE_API_ORIGIN, FakeJobTrackerApi } from './fakeApi';
import {
  installSolidesRoute,
  SOLIDES_WIZARD_URL,
  type WizardHtml,
} from './solidesWizard';

export interface FillFixtures {
  api: FakeJobTrackerApi;
  run: ApplyRun;
  plan: ApplyFillPlan;
}

/** Fake API + wizard route + stored settings, shared by the fill specs. */
export async function installFillFixtures(
  context: BrowserContext,
  serviceWorker: Worker,
  wizardHtml: WizardHtml,
  applyUrl: string = SOLIDES_WIZARD_URL,
): Promise<FillFixtures> {
  const run = makeApplyRun();
  const plan = makeFillPlan(run, applyUrl);
  const api = new FakeJobTrackerApi(run, plan);
  await api.install(context);
  await installSolidesRoute(context, wizardHtml);
  await seedSettings(serviceWorker, {
    apiBaseUrl: FAKE_API_ORIGIN,
    apiKey: 'e2e-key',
  });
  return { api, run, plan };
}

/** Open the wizard URL in a fresh tab (route fixture serves the DOM). */
export async function openWizardPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto(SOLIDES_WIZARD_URL);
  return page;
}

/** Poll until the newest fill report satisfies `predicate`, then return it. */
export async function waitForLastReport(
  api: FakeJobTrackerApi,
  predicate: (report: FillReportPayload) => boolean,
  timeoutMs = 30_000,
): Promise<FillReportPayload> {
  await expect
    .poll(
      () => {
        const report = api.reports.at(-1);
        return report !== undefined && predicate(report);
      },
      { timeout: timeoutMs },
    )
    .toBe(true);
  const report = api.reports.at(-1);
  if (!report) throw new Error('waitForLastReport: no report recorded');
  return report;
}

/** Submit/Salvar click flags the wizard fixture records on <body>. */
export async function readSubmitFlags(
  page: Page,
): Promise<{ submit: string | null; save: string | null }> {
  return page.evaluate(() => ({
    submit: document.body.getAttribute('data-submit-clicked'),
    save: document.body.getAttribute('data-save-clicked'),
  }));
}

/** Seed browser.storage.session so the content script picks up the fill. */
export async function seedFillSession(
  serviceWorker: Worker,
  run: ApplyRun,
  plan: ApplyFillPlan,
): Promise<ActiveFill> {
  const activeFill: ActiveFill = {
    runId: run.id,
    plan,
    startedAt: '2026-12-02T00:00:00.000Z',
  };
  await seedActiveFill(serviceWorker, activeFill);
  return activeFill;
}

/** Drive a fill that must hard-block: installs fixtures, seeds the session,
 * opens the wizard, and asserts the blocker report left the DOM untouched. */
export async function expectBlockedFill(args: {
  context: BrowserContext;
  serviceWorker: Worker;
  wizardHtml: WizardHtml;
  blockerText: string;
  disableBoundary?: boolean;
}): Promise<void> {
  const { api, run, plan } = await installFillFixtures(
    args.context,
    args.serviceWorker,
    args.wizardHtml,
  );
  if (args.disableBoundary) {
    // Empty spec override = the site has no defined submit boundary.
    await seedBoundaries(args.serviceWorker, { solides: {} });
  }
  await seedFillSession(args.serviceWorker, run, plan);

  const page = await openWizardPage(args.context);
  const report = await waitForLastReport(
    api,
    (r) => typeof r.blocker === 'string',
  );
  expect(report.blocker).toContain(args.blockerText);
  expect(report.done).toBe(false);
  expect(report.filled).toHaveLength(0);

  const value = await page.evaluate(() => {
    const el = document.getElementById('observacoes');
    return el instanceof HTMLTextAreaElement ? el.value : 'missing';
  });
  expect(value).toBe('');
}
