import type { BrowserContext } from '@playwright/test';

export const SOLIDES_WIZARD_ORIGIN = 'https://app.vagas.solides.com.br';
export const SOLIDES_WIZARD_URL = `${SOLIDES_WIZARD_ORIGIN}/curriculo?vacancyId=42`;

export interface WizardField {
  id: string;
  label: string;
  kind?: 'text' | 'textarea' | 'select' | 'checkbox' | 'radio';
  options?: string[];
  name?: string;
  ariaLabel?: string;
}

export interface WizardStep {
  title: string;
  fields: WizardField[];
}

function renderField(field: WizardField): string {
  const name = field.name ?? field.id;
  const aria = field.ariaLabel ? ` aria-label="${field.ariaLabel}"` : '';
  switch (field.kind ?? 'text') {
    case 'textarea':
      return `<div class="field"><label for="${field.id}">${field.label}</label><textarea id="${field.id}" name="${name}"></textarea></div>`;
    case 'select':
      return `<div class="field"><label for="${field.id}">${field.label}</label><select id="${field.id}" name="${name}"><option value=""></option>${(field.options ?? []).map((o) => `<option value="${o}">${o}</option>`).join('')}</select></div>`;
    case 'checkbox':
      return `<div class="field"><label class="check"><input id="${field.id}" name="${name}" type="checkbox"${aria}> ${field.label}</label></div>`;
    case 'radio':
      return `<fieldset class="field"><legend>${field.label}</legend>${(
        field.options ?? []
      )
        .map(
          (o) =>
            `<label class="radio"><input type="radio" name="${name}" id="${field.id}-${o}" value="${o}"${aria}> ${o}</label>`,
        )
        .join('')}</fieldset>`;
    default:
      return `<div class="field"><label for="${field.id}">${field.label}</label><input id="${field.id}" name="${name}" type="text"${aria}></div>`;
  }
}

/**
 * Sólides-like `/curriculo` wizard: steps swap in place on "Próximo" (the real
 * wizard is an SPA), the last step shows only the submit-like control which
 * records clicks into `data-submit-clicked` instead of navigating.
 */
export function buildSolidesWizardHtml(steps: WizardStep[]): string {
  const sections = steps
    .map((step, index) => {
      const fields = step.fields.map(renderField).join('\n');
      const action =
        index === steps.length - 1
          ? '<button type="button" id="aa-submit">Enviar candidatura</button>'
          : '<button type="button" class="aa-next">Próximo</button>';
      return `<section class="aa-step" data-step="${index}"${index === 0 ? '' : ' hidden'}>\n<h2>${step.title}</h2>\n${fields}\n${action}\n</section>`;
    })
    .join('\n');
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Candidatura — Sólides</title></head>
<body>
<main>
<h1>Candidatura</h1>
${sections}
</main>
<script>
(function () {
  var steps = Array.prototype.slice.call(document.querySelectorAll('.aa-step'));
  function show(index) {
    steps.forEach(function (step, i) { step.hidden = i !== index; });
  }
  document.querySelectorAll('.aa-next').forEach(function (button) {
    button.addEventListener('click', function () {
      var current = button.closest('.aa-step');
      var index = steps.indexOf(current);
      if (index >= 0 && index < steps.length - 1) show(index + 1);
    });
  });
  var submit = document.getElementById('aa-submit');
  if (submit) {
    submit.addEventListener('click', function () {
      document.body.setAttribute('data-submit-clicked', 'true');
    });
  }
})();
</script>
</body>
</html>`;
}

/** Sólides login wall: a password field makes hasLoginWall() trip. */
export function buildSolidesLoginWallHtml(): string {
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Entrar — Sólides</title></head>
<body>
<main>
<h1>Entrar</h1>
<form>
<label for="email">E-mail</label>
<input id="email" name="email" type="email">
<label for="password">Senha</label>
<input id="password" name="password" type="password">
<button type="submit">Entrar</button>
</form>
</main>
</body>
</html>`;
}

/** Three-step Sólides-like candidatura wizard used by the fill specs. */
export const SOLIDES_STEPS: WizardStep[] = [
  {
    title: 'Dados pessoais',
    fields: [
      { id: 'full-name', label: 'Nome completo' },
      { id: 'email', label: 'E-mail' },
      { id: 'phone', label: 'Telefone' },
      { id: 'city', label: 'Cidade' },
    ],
  },
  {
    title: 'Perfil profissional',
    fields: [
      { id: 'linkedin', label: 'LinkedIn' },
      { id: 'github', label: 'GitHub' },
      { id: 'website', label: 'Portfólio' },
      {
        id: 'salary',
        label: 'Pretensão salarial',
        kind: 'select',
        options: ['R$ 10.000', 'R$ 15.000', 'R$ 20.000'],
      },
      {
        id: 'pronouns',
        label: 'Pronome',
        kind: 'select',
        options: ['Prefiro não informar', 'ela/dela', 'ele/dele', 'elu/delu'],
      },
      {
        id: 'work-auth',
        label: 'Possui autorização para trabalhar no Brasil?',
        kind: 'checkbox',
      },
      {
        id: 'sponsorship',
        label: 'Patrocínio de visto',
        kind: 'radio',
        name: 'sponsorship',
        ariaLabel: 'Patrocínio de visto',
        options: ['Sim', 'Não'],
      },
    ],
  },
  {
    title: 'Revisão',
    fields: [{ id: 'observacoes', label: 'Observações', kind: 'textarea' }],
  },
];

export type WizardHtml = string | ((url: URL) => string);

/** Serve wizard HTML for any *.vagas.solides.com.br URL via route interception. */
export async function installSolidesRoute(
  context: BrowserContext,
  html: WizardHtml,
): Promise<void> {
  await context.route(
    (url) => url.hostname.endsWith('vagas.solides.com.br'),
    (route) => {
      const url = new URL(route.request().url());
      const body = typeof html === 'function' ? html(url) : html;
      return route.fulfill({ contentType: 'text/html', body });
    },
  );
}
