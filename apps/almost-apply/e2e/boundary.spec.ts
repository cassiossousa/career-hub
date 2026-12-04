import { expect, test } from './fixtures/extension';
import { expectBlockedFill, installFillFixtures } from './fixtures/fillSession';
import {
  buildSolidesWizardHtml,
  type WizardStep,
} from './fixtures/solidesWizard';

const LEVER_APPLY_URL = 'https://boards.lever.co/acme/jobs/12345';

const NO_BOUNDARY_STEP: WizardStep[] = [
  {
    title: 'Dados',
    fields: [{ id: 'observacoes', label: 'Observações', kind: 'textarea' }],
  },
];

// A page whose only controls are Salvar/Cancelar: no next-like control and
// nothing matching the submit-boundary spec - the limit is unidentifiable.
const NO_ADVANCE_HTML = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Currículo - Sólides</title></head>
<body>
<main>
<h1>Currículo</h1>
<section>
<h2>Dados</h2>
<div class="field">
<label for="observacoes">Observações</label>
<textarea id="observacoes" name="observacoes"></textarea>
</div>
<div class="aa-actions">
<button type="button">Salvar currículo</button>
<button type="button">Cancelar</button>
</div>
</section>
</main>
</body>
</html>`;

test.describe('almost-apply submit boundary', () => {
  test('claim is refused for a site with no defined boundary', async ({
    extensionContext,
    serviceWorker,
    extensionId,
  }) => {
    const { api } = await installFillFixtures(
      extensionContext,
      serviceWorker,
      buildSolidesWizardHtml(NO_BOUNDARY_STEP),
      LEVER_APPLY_URL,
    );

    const popup = await extensionContext.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await popup.getByRole('button', { name: 'Start fill' }).click();

    // The background rejects the claim before the fill-claim POST: the
    // popup shows the guard error and no tab is ever opened.
    await expect(
      popup.getByText(/no submit boundary defined for boards\.lever\.co/),
    ).toBeVisible({ timeout: 15_000 });
    expect(
      api.requests.filter(
        (r) => r.method === 'POST' && r.path.includes('fill-claim'),
      ),
    ).toHaveLength(0);
    // No application tab was ever opened for the unsupported host.
    expect(
      extensionContext.pages().some((p) => p.url().includes('boards.lever.co')),
    ).toBe(false);
  });

  test('a disabled boundary hard-blocks every autofill action', async ({
    extensionContext,
    serviceWorker,
  }) => {
    await expectBlockedFill({
      context: extensionContext,
      serviceWorker,
      wizardHtml: buildSolidesWizardHtml(NO_BOUNDARY_STEP),
      blockerText: 'no submit boundary defined for solides',
      disableBoundary: true,
    });
  });

  test('a page where the limit cannot be identified fills nothing', async ({
    extensionContext,
    serviceWorker,
  }) => {
    await expectBlockedFill({
      context: extensionContext,
      serviceWorker,
      wizardHtml: NO_ADVANCE_HTML,
      blockerText: 'submit boundary not found on solides',
    });
  });
});
