import type { Page } from '@playwright/test';
import { FAKE_PHOTO_PNG } from './fixtures/applyRunData';
import { expect, readActiveFill, test } from './fixtures/extension';
import {
  installFillFixtures,
  readSubmitFlags,
  waitForLastReport,
} from './fixtures/fillSession';
import {
  buildSolidesWizardHtml,
  SOLIDES_STEPS,
  SOLIDES_WIZARD_URL,
} from './fixtures/solidesWizard';

const FIELD_IDS = [
  'nome-completo',
  'email-secundario',
  'cpf',
  'celular',
  'nascimento',
  'linkedin',
  'deficiencia-Sim',
  'deficiencia-Não',
  'sexo',
  'raca',
  'orientacao',
  'genero',
  'foto',
  'resumo',
  'cargos',
  'exp-cargo',
  'exp-empresa',
  'habilidade-nome',
  'habilidade-nivel',
  'video',
  'portfolio',
  'rg',
  'estado-civil',
  'cep',
  'estado',
  'cidade',
  'bairro',
  'rua',
  'numero',
  'complemento',
  'salario',
  'cnh-Sim',
  'cnh-Não',
  'indicado-Sim',
  'indicado-Não',
  'instagram',
  'facebook',
] as const;

async function readFieldValues(page: Page): Promise<Record<string, string>> {
  return page.evaluate(
    (ids) => {
      const values: Record<string, string> = {};
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el === null) {
          values[id] = '';
          continue;
        }
        if (el.getAttribute('role') === 'combobox') {
          values[id] = el.getAttribute('data-value') ?? '';
        } else if (el instanceof HTMLInputElement && el.type === 'checkbox') {
          values[id] = el.checked ? 'checked' : 'unchecked';
        } else if (el instanceof HTMLInputElement && el.type === 'radio') {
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
  test('popup claim drives a full section-by-section fill and reports done', async ({
    extensionContext,
    serviceWorker,
    extensionId,
  }) => {
    const { api, plan } = await installFillFixtures(
      extensionContext,
      serviceWorker,
      () => buildSolidesWizardHtml(SOLIDES_STEPS),
    );
    const slots = plan.slots;
    const disabilityId = `deficiencia-${slots.disability_status}`;
    const disabilityOther =
      slots.disability_status === 'Sim' ? 'deficiencia-Não' : 'deficiencia-Sim';
    // 'Cidade' combobox options are bare city names; the location slot is
    // 'City, UF' - the engine partial-matches and picks the city option.
    const cityOption = (slots.location ?? '').split(',')[0]?.trim() ?? '';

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

    // The human attaches the profile photo - file inputs are never
    // auto-filled. Simulate the attachment while the driver works.
    await wizardPage.setInputFiles('#foto', {
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: FAKE_PHOTO_PNG,
    });

    // The driver walks sections with ~1s settle delays; combobox fills add
    // ~1s each - allow generous headroom.
    const report = await waitForLastReport(api, (r) => r.done === true, 90_000);
    expect(report?.pageCount).toBe(SOLIDES_STEPS.length);
    expect(report?.filled.map((f) => f.key)).toEqual(
      expect.arrayContaining([
        'nome-completo',
        'cpf',
        'celular',
        'nascimento',
        'linkedin',
        // Radio/checkbox groups sharing a `name` report once under the
        // group key, not per option id.
        'deficiencia',
        'sexo',
        'raca',
        'orientacao',
        'genero',
        'portfolio',
        'cidade',
        'salario',
      ]),
    );
    // Everything else is reported honestly: unanswered slots, comboboxes
    // without values, radios without answers, NEVER_FILL fields, file input.
    expect(report?.missed.length).toBeGreaterThan(0);

    // Values persist in the DOM across the hidden earlier sections.
    const values = await readFieldValues(wizardPage);
    expect(values['nome-completo']).toBe(slots.full_name);
    expect(values.cpf).toBe(slots.cpf);
    expect(values.celular).toBe(slots.phone);
    expect(values.nascimento).toBe(slots.birth_date);
    expect(values.linkedin).toBe(slots.linkedin);
    expect(values[disabilityId]).toBe('checked');
    expect(values[disabilityOther]).toBe('unchecked');
    // Diversity comboboxes were opened and the slot option was clicked.
    expect(values.sexo).toBe(slots.sex_at_birth);
    expect(values.raca).toBe(slots.ethnicity);
    expect(values.orientacao).toBe(slots.sexual_orientation);
    expect(values.genero).toBe(slots.gender);
    expect(values.cidade).toBe(cityOption);
    expect(values.portfolio).toBe(slots.website);
    expect(values.salario).toBe(slots.salary_expectation);

    // Fields with no backend answer stay empty - critically, the secondary
    // email must NOT receive the primary address, and sensitive fields the
    // plan cannot answer (RG, CEP, address, CNH, indicacao) stay untouched.
    for (const id of [
      'email-secundario',
      'resumo',
      'cargos',
      'exp-cargo',
      'exp-empresa',
      'habilidade-nome',
      'habilidade-nivel',
      'video',
      'rg',
      'estado-civil',
      'cep',
      'estado',
      'bairro',
      'rua',
      'numero',
      'complemento',
      'cnh-Sim',
      'cnh-Não',
      'indicado-Sim',
      'indicado-Não',
      'instagram',
      'facebook',
    ] as const) {
      expect(values[id]).toBe(
        id.endsWith('-Sim') || id.endsWith('-Não') ? 'unchecked' : '',
      );
    }

    // The photo the human attached is still there.
    const photoFiles = await wizardPage.evaluate(() => {
      const el = document.getElementById('foto');
      return el instanceof HTMLInputElement ? (el.files?.length ?? 0) : 0;
    });
    expect(photoFiles).toBe(1);

    // The driver advanced through "Avancar" into the final review step -
    // the last section is visible and holds only the submit-like control.
    const lastStepVisible = await wizardPage.evaluate(() => {
      const steps = document.querySelectorAll('.aa-step');
      const last = steps[steps.length - 1];
      return last instanceof HTMLElement ? !last.hidden : false;
    });
    expect(lastStepVisible).toBe(true);

    // Neither the submit-like control nor Salvar/Cancelar was ever clicked.
    const flags = await readSubmitFlags(wizardPage);
    expect(flags.submit).toBeNull();
    expect(flags.save).toBeNull();

    // A done report clears the active fill from session storage.
    await expect
      .poll(async () => (await readActiveFill(serviceWorker)) === null)
      .toBe(true);
  });
});
