/**
 * DOM-side fill engine for the Sólides application wizard.
 *
 * Ports the backend's canonical-slot heuristics
 * (job-tracker-api `domain/apply_answer_slots.py`) and adds pt-BR
 * patterns, since the Sólides wizard is Portuguese. Everything here is
 * pure DOM + string logic so it stays unit-testable under jsdom.
 */

// prettier-ignore
// biome-ignore format: prettier and biome disagree on broken-union style
type DomFieldKind =
  | 'text'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'file'
  | 'other';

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
  // 'pronome' contains 'nome' — it must precede the full_name patterns.
  ['pronome', 'pronouns'],
  ['nomecompleto', 'full_name'],
  ['fullname', 'full_name'],
  ['nome', 'full_name'],
  ['name', 'full_name'],
  ['email', 'email'],
  ['telefone', 'phone'],
  ['celular', 'phone'],
  ['phone', 'phone'],
  ['mobile', 'phone'],
  ['cidade', 'location'],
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
  ['elegivel', 'work_authorization'],
  ['visto', 'sponsorship'],
  ['sponsorship', 'sponsorship'],
  ['salario', 'salary_expectation'],
  ['salarial', 'salary_expectation'],
  ['salary', 'salary_expectation'],
  ['remuneracao', 'salary_expectation'],
  ['mudanca', 'relocation'],
  ['realocar', 'relocation'],
  ['relocation', 'relocation'],
  ['datainicio', 'start_date'],
  ['startdate', 'start_date'],
  ['disponibilidade', 'start_date'],
  ['genero', 'gender'],
  ['etnia', 'ethnicity'],
  ['raca', 'ethnicity'],
  ['veterano', 'veteran_status'],
  ['deficiencia', 'disability_status'],
];

export function matchSlot(text: string): string | null {
  const normalized = normalize(text);
  for (const [pattern, slot] of SLOT_PATTERNS) {
    if (normalized.includes(pattern)) {
      if (
        slot === 'full_name' &&
        /company|user|file|empresa|usuario|arquivo/.test(normalized)
      ) {
        continue;
      }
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
  if (element.id) {
    const label = document.querySelector(
      `label[for="${CSS.escape(element.id)}"]`,
    );
    const labelText = label?.textContent;
    if (labelText?.trim()) return labelText.trim();
  }
  const wrapping = element.closest('label');
  const wrappingText = wrapping?.textContent;
  if (wrappingText?.trim()) return wrappingText.trim();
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
    if (element instanceof HTMLInputElement && element.disabled) continue;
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
  // eslint-disable-next-line @typescript-eslint/unbound-method -- detached on purpose; invoked via .call() with the element as `this`.
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(element, value);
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

/** Fill one DOM field; returns a short outcome token for the report. */
export function fillField(
  field: DomField,
  value: string,
): 'filled' | 'skipped' | 'failed' {
  const el = field.element;
  try {
    if (el instanceof HTMLInputElement && el.type === 'file') return 'skipped';
    if (el instanceof HTMLInputElement && el.type === 'checkbox')
      return fillCheckbox(el, value);
    if (el instanceof HTMLInputElement && el.type === 'radio')
      return fillRadio(el, field, value);
    if (el instanceof HTMLSelectElement) return fillSelect(el, value);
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
