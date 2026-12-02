/**
 * DOM-side fill engine for the Sólides application wizard.
 *
 * Ports the backend's canonical-slot heuristics
 * (job-tracker-api `domain/apply_answer_slots.py`) and adds pt-BR
 * patterns, since the Sólides wizard is Portuguese. Everything here is
 * pure DOM + string logic so it stays unit-testable under jsdom.
 */

export const DOM_FIELD_KINDS = [
  'text',
  'textarea',
  'select',
  'checkbox',
  'radio',
  'combobox',
  'file',
  'other',
] as const;
type DomFieldKind = (typeof DOM_FIELD_KINDS)[number];

export interface DomField {
  element: HTMLElement;
  kind: DomFieldKind;
  label: string;
  key: string;
}

const SKIP_INPUT_TYPES = new Set([
  'hidden',
  'submit',
  'button',
  'image',
  'reset',
  'password',
]);

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/** Ordered (normalized pattern -> canonical slot); first match wins. */
const SLOT_PATTERNS: ReadonlyArray<readonly [string, string]> = [
  ['primeironome', 'first_name'],
  ['firstname', 'first_name'],
  ['givenname', 'first_name'],
  ['sobrenome', 'last_name'],
  ['ultimonome', 'last_name'],
  ['lastname', 'last_name'],
  ['familyname', 'last_name'],
  ['surname', 'last_name'],
  // 'pronome'/'pronouns' contain 'nome' — they must precede full_name.
  ['pronome', 'pronouns'],
  ['pronouns', 'pronouns'],
  ['nomecompleto', 'full_name'],
  ['fullname', 'full_name'],
  ['nome', 'full_name'],
  ['name', 'full_name'],
  // "Email secundário" resolves its own slot BEFORE generic 'email' claims it.
  ['emailsecundario', 'secondary_email'],
  ['secondaryemail', 'secondary_email'],
  ['email', 'email'],
  ['telefone', 'phone'],
  ['celular', 'phone'],
  ['phone', 'phone'],
  ['mobile', 'phone'],
  ['telephone', 'phone'],
  ['cpf', 'cpf'],
  ['cidade', 'location'],
  ['city', 'location'],
  ['localizacao', 'location'],
  ['location', 'location'],
  ['linkedin', 'linkedin'],
  ['github', 'github'],
  ['site', 'website'],
  ['portfolio', 'website'],
  ['website', 'website'],
  ['autorizacao', 'work_authorization'],
  ['authorizedtowork', 'work_authorization'],
  ['workauthorization', 'work_authorization'],
  ['eligibletowork', 'work_authorization'],
  ['elegivel', 'work_authorization'],
  ['visto', 'sponsorship'],
  ['visa', 'sponsorship'],
  ['sponsorship', 'sponsorship'],
  ['salario', 'salary_expectation'],
  ['salarial', 'salary_expectation'],
  ['salary', 'salary_expectation'],
  ['compensation', 'salary_expectation'],
  ['remuneracao', 'salary_expectation'],
  ['mudanca', 'relocation'],
  ['realocar', 'relocation'],
  ['relocation', 'relocation'],
  ['willingtorelocate', 'relocation'],
  ['datainicio', 'start_date'],
  ['startdate', 'start_date'],
  ['disponibilidade', 'start_date'],
  ['availability', 'start_date'],
  // "Data de nascimento" normalizes to 'datadenascimento' (extra 'de').
  ['datadenascimento', 'birth_date'],
  ['datanascimento', 'birth_date'],
  ['datenascimento', 'birth_date'],
  ['birthdate', 'birth_date'],
  ['genero', 'gender'],
  ['gender', 'gender'],
  ['etnia', 'ethnicity'],
  ['raca', 'ethnicity'],
  // Sólides "raça/cor" can normalize to 'raacacor' (double-a).
  ['raacacor', 'ethnicity'],
  ['race', 'ethnicity'],
  // 'orientacaosexual' contains 'sex' — orientation must precede sex. The
  // slot is 'sex_at_birth' so 'sexual_orientation' facts can't out-compete it.
  ['orientacao', 'sexual_orientation'],
  ['orientation', 'sexual_orientation'],
  ['sex', 'sex_at_birth'],
  ['veterano', 'veteran_status'],
  ['veteran', 'veteran_status'],
  ['deficiencia', 'disability_status'],
  ['disability', 'disability_status'],
  // Sólides "Outras" step — sensitive application facts (never portfolio).
  ['cnh', 'cnh'],
  ['estadocivil', 'marital_status'],
  ['maritalstatus', 'marital_status'],
  // Bare 'estado'/'province' is the UF field — 'estadocivil' above wins
  // first for "Estado Civil".
  ['estado', 'address_state'],
  ['province', 'address_state'],
  // Bare 'rg' is a substring of 'cargo'/'charge' — matchSlot guards those.
  ['rg', 'rg'],
  ['cep', 'postal_code'],
  ['zipcode', 'postal_code'],
  ['postalcode', 'postal_code'],
  ['bairro', 'address_neighborhood'],
  ['district', 'address_neighborhood'],
  ['neighborhood', 'address_neighborhood'],
  ['rua', 'address_street'],
  ['street', 'address_street'],
  ['numero', 'address_number'],
  ['number', 'address_number'],
  ['addressnumber', 'address_number'],
  ['complemento', 'address_complement'],
  ['complement', 'address_complement'],
  ['addresscomplement', 'address_complement'],
  ['indicado', 'referral'],
  ['indicacao', 'referral'],
  ['referral', 'referral'],
];

// Per-slot deny rules, checked when a SLOT_PATTERNS entry matches: the
// normalized label must NOT match the regex or the slot is skipped.
const SLOT_EXCLUSIONS: ReadonlyArray<readonly [string, RegExp]> = [
  // Containers/roles that contain 'nome' but are not a person's name.
  [
    'full_name',
    /company|user|file|empresa|usuario|arquivo|habilidade|skill|produto|product|curso|course|projeto|project|cargo|position|funcao|role|escola|school|instituicao|institution|idioma|language|moeda|currency|banco|bank|categoria|category|tag/,
  ],
  // 'RG' is a substring of 'cargo'/'charge'/'encargo' — never let
  // those fields receive the document number.
  ['rg', /cargo|charge|encargo/],
  // "Qual a categoria da sua CNH?" asks for the license category
  // (A–E), not the yes/no — leave it for the human. ('categoria', not
  // 'category': the hasCNH radio group name contains 'Category'.)
  ['cnh', /categoria/],
];

// Hard denylist: social-profile links and video-presentation URLs are never
// auto-filled — the human decides (a required video means don't apply).
const NEVER_FILL = /instagram|facebook|fbcom|video|apresentacao/i;

function isSlotExcluded(slot: string, normalized: string): boolean {
  return SLOT_EXCLUSIONS.some(
    ([excludedSlot, pattern]) =>
      excludedSlot === slot && pattern.test(normalized),
  );
}

export function matchSlot(text: string): string | null {
  const normalized = normalize(text);
  if (NEVER_FILL.test(normalized)) return null;
  for (const [pattern, slot] of SLOT_PATTERNS) {
    if (normalized.includes(pattern) && !isSlotExcluded(slot, normalized)) {
      return slot;
    }
  }
  return null;
}

function isVisible(element: HTMLElement): boolean {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    if (element.type === 'hidden') return false;
  }
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    style.visibility !== 'hidden' &&
    style.display !== 'none'
  );
}

function associatedLabelText(element: HTMLElement): string {
  if (element.id) {
    const label = document.querySelector(
      `label[for="${CSS.escape(element.id)}"]`,
    );
    const labelText = label?.textContent;
    if (labelText?.trim()) return labelText.trim();
  }
  // Radio/checkbox groups: the fieldset legend is the question, while the
  // wrapping <label> only carries the option text ("Sim"/"Não").
  const legendText = element
    .closest('fieldset')
    ?.querySelector('legend')?.textContent;
  if (legendText?.trim()) return legendText.trim();
  const wrappingText = element.closest('label')?.textContent;
  return wrappingText?.trim() ?? '';
}

function fieldLabel(element: HTMLElement): string {
  const aria = element.getAttribute('aria-label');
  if (aria) return aria;
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim();
    if (text) return text;
  }
  const associated = associatedLabelText(element);
  if (associated) return associated;
  const placeholder =
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
      ? element.placeholder
      : '';
  if (placeholder) return placeholder;
  const name = element.getAttribute('name') ?? '';
  return name.replace(/[_-]+/g, ' ');
}

function classifyInput(element: HTMLInputElement): DomFieldKind {
  if (element.type === 'checkbox') return 'checkbox';
  if (element.type === 'radio') return 'radio';
  if (element.type === 'file') return 'file';
  if (SKIP_INPUT_TYPES.has(element.type)) return 'other';
  return 'text';
}

function classify(element: HTMLElement): DomFieldKind {
  if (element.getAttribute('role') === 'combobox') return 'combobox';
  if (element instanceof HTMLTextAreaElement) return 'textarea';
  if (element instanceof HTMLSelectElement) return 'select';
  if (element instanceof HTMLInputElement) return classifyInput(element);
  return 'other';
}

export function extractFields(root: ParentNode = document): DomField[] {
  const fields: DomField[] = [];
  const elements = root.querySelectorAll<HTMLElement>(
    'input, textarea, select, [role="combobox"], [contenteditable="true"]',
  );
  for (const element of elements) {
    if (!isVisible(element)) continue;
    if (
      element.hasAttribute('disabled') ||
      element.getAttribute('aria-disabled') === 'true'
    )
      continue;
    const kind = classify(element);
    if (kind === 'other') continue;
    fields.push({
      element,
      kind,
      label: fieldLabel(element),
      key: element.id || element.getAttribute('name') || '',
    });
  }
  return fields;
}

function setNativeValue(
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  value: string,
): void {
  const proto =
    element instanceof HTMLInputElement
      ? HTMLInputElement.prototype
      : element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLSelectElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set?.bind(
    element,
  );
  if (setter) {
    setter(value);
  } else {
    element.value = value;
  }
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

function truthy(value: string): boolean {
  return /^(?:yes|y|true|1|sim|correct)/i.test(value.trim());
}

function fillCheckbox(
  el: HTMLInputElement,
  value: string,
): 'filled' | 'skipped' {
  el.checked = truthy(value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return 'filled';
}

function fillRadio(
  el: HTMLInputElement,
  field: DomField,
  value: string,
): 'filled' | 'skipped' {
  // Radio groups share a name; check this input when its value/label
  // matches, otherwise leave for the human.
  const target = normalize(`${el.value} ${field.label}`);
  const wanted = normalize(value);
  if (!target.includes(wanted) && !wanted.includes(target)) return 'skipped';
  el.checked = true;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return 'filled';
}

function fillSelect(
  el: HTMLSelectElement,
  value: string,
): 'filled' | 'skipped' {
  const wanted = normalize(value);
  const options = Array.from(el.options);
  const option =
    options.find((opt) => normalize(opt.text) === wanted) ??
    options.find(
      (opt) =>
        normalize(opt.text).includes(wanted) ||
        wanted.includes(normalize(opt.text)),
    );
  if (!option) return 'skipped';
  el.value = option.value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return 'filled';
}

function fillPlainText(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLElement,
  value: string,
): 'filled' | 'skipped' {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    if (el.value === value) return 'filled';
    setNativeValue(el, value);
    return 'filled';
  }
  if (el.getAttribute('contenteditable') === 'true') {
    el.textContent = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return 'filled';
  }
  return 'skipped';
}

const COMBOBOX_SETTLE_MS = 120;
const COMBOBOX_MAX_TRIES = 8;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Open a role=combobox dropdown and click the option matching `value`. */
async function fillCombobox(
  el: HTMLElement,
  value: string,
): Promise<'filled' | 'skipped'> {
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  el.click();
  const wanted = normalize(value);
  for (let attempt = 0; attempt < COMBOBOX_MAX_TRIES; attempt += 1) {
    const options = document.querySelectorAll<HTMLElement>(
      '[role="option"], [role="listbox"] li, [role="listbox"] [role="option"]',
    );
    for (const option of options) {
      if (!isVisible(option)) continue;
      const text = normalize(option.textContent);
      if (text === wanted || text.includes(wanted) || wanted.includes(text)) {
        option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        option.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        option.click();
        return 'filled';
      }
    }
    await sleep(COMBOBOX_SETTLE_MS);
  }
  return 'skipped';
}

/** Fill one DOM field; returns a short outcome token for the report. */
export async function fillField(
  field: DomField,
  value: string,
): Promise<'filled' | 'skipped' | 'failed'> {
  const el = field.element;
  try {
    if (el instanceof HTMLInputElement && el.type === 'file') return 'skipped';
    if (el instanceof HTMLInputElement && el.type === 'checkbox')
      return fillCheckbox(el, value);
    if (el instanceof HTMLInputElement && el.type === 'radio')
      return fillRadio(el, field, value);
    if (el instanceof HTMLSelectElement) return fillSelect(el, value);
    if (field.kind === 'combobox') return await fillCombobox(el, value);
    return fillPlainText(el, value);
  } catch {
    return 'failed';
  }
}

const SUBMIT_LIKE =
  /enviar|submit|finalizar|concluir|candidat|apply|send|complete/i;
const NEXT_LIKE = /pr[óo]ximo|avan[çc]ar|continuar|next|continue|seguir/i;

function isSubmitLike(element: HTMLElement): boolean {
  const text = `${element.textContent} ${element.getAttribute('aria-label') ?? ''}`;
  return SUBMIT_LIKE.test(text);
}

export function findNextButton(
  root: ParentNode = document,
): HTMLElement | null {
  const candidates = root.querySelectorAll<HTMLElement>(
    'button, a[role="button"], input[type="submit"], [role="button"]',
  );
  for (const el of candidates) {
    if (!isVisible(el)) continue;
    if (isSubmitLike(el)) continue;
    const text = `${el.textContent} ${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('value') ?? ''}`;
    if (NEXT_LIKE.test(text)) return el;
  }
  return null;
}

export function hasLoginWall(): boolean {
  if (
    /(?:^|[/.])(?:(?:sign|log)[-_]?in|entrar)/i.test(window.location.pathname)
  )
    return true;
  return document.querySelector('input[type="password"]') !== null;
}
