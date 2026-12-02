import { expect, test } from './fixtures/extension';
import {
  installFillFixtures,
  openWizardPage,
  seedFillSession,
  waitForLastReport,
} from './fixtures/fillSession';
import { buildSolidesLoginWallHtml } from './fixtures/solidesWizard';

test.describe('almost-apply login wall', () => {
  test('reports a login blocker instead of filling when a password wall shows', async ({
    extensionContext,
    serviceWorker,
  }) => {
    const { api, run, plan } = await installFillFixtures(
      extensionContext,
      serviceWorker,
      buildSolidesLoginWallHtml(),
    );
    await seedFillSession(serviceWorker, run, plan);

    await openWizardPage(extensionContext);

    const report = await waitForLastReport(
      api,
      (r) => typeof r.blocker === 'string',
    );
    expect(report.blocker).toContain('login');
    expect(report?.done).toBe(false);
    expect(report?.filled).toHaveLength(0);
  });
});
