import { expect, test } from './fixtures/extension';
import {
  installFillFixtures,
  openWizardPage,
  readSubmitFlags,
  seedFillSession,
  waitForLastReport,
} from './fixtures/fillSession';
import {
  buildSolidesWizardHtml,
  type WizardStep,
} from './fixtures/solidesWizard';

const REVIEW_STEP_ONLY: WizardStep[] = [
  {
    title: 'Revisão final',
    fields: [{ id: 'observacoes', label: 'Observações', kind: 'textarea' }],
  },
];

test.describe('almost-apply never-submit invariant', () => {
  test('fills the last step and stops without clicking Enviar candidatura', async ({
    extensionContext,
    serviceWorker,
  }) => {
    const { api, run, plan } = await installFillFixtures(
      extensionContext,
      serviceWorker,
      () => buildSolidesWizardHtml(REVIEW_STEP_ONLY),
    );
    await seedFillSession(serviceWorker, run, plan);

    const page = await openWizardPage(extensionContext);

    const report = await waitForLastReport(api, (r) => r.done === true);
    expect(report?.filled.map((f) => f.key)).toContain('observacoes');
    expect(report?.pageCount).toBe(1);

    // The review step's only advance path is the submit-like button — the
    // driver must leave it (and Salvar/Cancelar) untouched and finish done.
    const flags = await readSubmitFlags(page);
    expect(flags.submit).toBeNull();
    expect(flags.save).toBeNull();
    const textarea = await page.evaluate(() => {
      const el = document.getElementById('observacoes');
      return el instanceof HTMLTextAreaElement ? el.value : '';
    });
    expect(textarea).toBe(plan.run.proposedAnswers.observacoes?.value);
  });
});
