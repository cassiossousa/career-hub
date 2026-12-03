export const WIZARD_KINDS = [
  'text',
  'textarea',
  'select',
  'checkbox',
  'radio',
  'combobox',
  'file',
] as const;
export type WizardKind = (typeof WIZARD_KINDS)[number];

export interface WizardField {
  id: string;
  label: string;
  kind?: WizardKind;
  options?: string[];
  name?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export interface WizardStep {
  title: string;
  fields: WizardField[];
}

export type WizardHtml = string | ((url: URL) => string);

function renderField(field: WizardField): string {
  const name = field.name ?? field.id;
  const aria = field.ariaLabel ? ` aria-label="${field.ariaLabel}"` : '';
  const disabled = field.disabled ? ' disabled' : '';
  switch (field.kind ?? 'text') {
    case 'textarea':
      return `<div class="field"><label for="${field.id}">${field.label}</label><textarea id="${field.id}" name="${name}"${disabled}></textarea></div>`;
    case 'select':
      return `<div class="field"><label for="${field.id}">${field.label}</label><select id="${field.id}" name="${name}"${disabled}><option value=""></option>${(field.options ?? []).map((o) => `<option value="${o}">${o}</option>`).join('')}</select></div>`;
    case 'checkbox':
      return `<div class="field"><label class="check"><input id="${field.id}" name="${name}" type="checkbox"${aria}${disabled}> ${field.label}</label></div>`;
    case 'radio':
      return `<fieldset class="field"><legend>${field.label}</legend>${(
        field.options ?? []
      )
        .map(
          (o) =>
            `<label class="radio"><input type="radio" name="${name}" id="${field.id}-${o}" value="${o}"${aria}${disabled}> ${o}</label>`,
        )
        .join('')}</fieldset>`;
    case 'file':
      return `<div class="field"><label for="${field.id}">${field.label}</label><input id="${field.id}" name="${name}" type="file"${aria}${disabled}></div>`;
    case 'combobox':
      // Sólides-style custom dropdown: div[role=combobox] + hidden listbox.
      // Real Sólides comboboxes render selected-text/placeholder content -
      // an empty div collapses to 0 height and fails the visibility gate.
      return `<div class="field"><span class="clabel">${field.label}</span><div role="combobox" id="${field.id}" aria-label="${field.ariaLabel ?? field.label}" tabindex="0"${disabled ? ' aria-disabled="true"' : ''}><span class="cb-text">Selecione...</span></div><ul role="listbox" hidden>${(field.options ?? []).map((o) => `<li role="option">${o}</li>`).join('')}</ul></div>`;
    default:
      return `<div class="field"><label for="${field.id}">${field.label}</label><input id="${field.id}" name="${name}" type="text"${aria}${disabled}></div>`;
  }
}

/**
 * Sólides-like `/curriculo` page: the real wizard is a single-page curriculum
 * editor where collapsible sections unlock via "Avançar" - not a multi-step
 * form. This fixture mirrors that: one page, one visible section at a time,
 * "Avançar" reveals the next section, and "Salvar currículo"/"Cancelar"/
 * "Enviar candidatura" all record clicks into `data-*-clicked` attributes so
 * specs can prove the driver never touches them.
 */
export function buildSolidesWizardHtml(steps: WizardStep[]): string {
  const sections = steps
    .map((step, index) => {
      const fields = step.fields.map(renderField).join('\n');
      const advance =
        index === steps.length - 1
          ? '<button type="button" id="aa-submit">Enviar candidatura</button>'
          : '<button type="button" class="aa-next">Avançar</button>';
      return `<section class="aa-step" data-step="${index}"${index === 0 ? '' : ' hidden'}>\n<h2>${step.title}</h2>\n${fields}\n<div class="aa-actions">\n<button type="button" id="aa-save-${index}">Salvar currículo</button>\n<button type="button" id="aa-cancel-${index}">Cancelar</button>\n${advance}\n</div>\n</section>`;
    })
    .join('\n');
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Currículo - Sólides</title></head>
<body>
<main>
<h1>Currículo</h1>
<nav class="aa-tabs" aria-label="Seções do currículo">
${steps.map((s) => `<span class="aa-tab">${s.title}</span>`).join('\n')}
</nav>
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
  // Combobox behavior: click opens the listbox, option click records the pick.
  document.querySelectorAll('[role="combobox"]').forEach(function (box) {
    box.addEventListener('click', function () {
      if (box.getAttribute('aria-disabled') === 'true') return;
      var list = box.parentElement.querySelector('[role="listbox"]');
      if (list) list.hidden = !list.hidden;
    });
  });
  document.querySelectorAll('[role="option"]').forEach(function (option) {
    option.addEventListener('click', function () {
      var list = option.closest('[role="listbox"]');
      var box = list && list.parentElement.querySelector('[role="combobox"]');
      if (box) {
        box.textContent = option.textContent;
        box.setAttribute('data-value', option.textContent);
      }
      if (list) list.hidden = true;
    });
  });
  document.querySelectorAll('[id^="aa-save-"], [id^="aa-cancel-"]').forEach(function (button) {
    button.addEventListener('click', function () {
      document.body.setAttribute('data-save-clicked', 'true');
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
<head><meta charset="utf-8"><title>Entrar - Sólides</title></head>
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
