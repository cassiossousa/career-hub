/**
 * DOM-side fill engine for the Sólides application wizard.
 *
 * Slot matching consumes the shared contract owned by job-tracker-api
 * (`domain/apply_slot_rules.json`, mirrored to `applySlotRules.json` by
 * `scripts/sync-slot-rules.mjs`) and adds nothing local except the
 * extension-only NEVER_FILL social denylist. Everything here is pure DOM +
 * string logic so it stays unit-testable under jsdom.
 */

import slotRulesJson from './applySlotRules.json';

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

interface SlotRulePattern {
  pattern: string;
  slot: string;
}

interface SlotRulesContract {
  version: number;
  patterns: SlotRulePattern[];
  slotExclusions: Record<string, string[]>;
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function isPatternEntry(value: unknown): value is SlotRulePattern {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.pattern === 'string' && typeof entry.slot === 'string';
}

function isExclusionMap(value: unknown): value is Record<string, string[]> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.values(value as Record<string, unknown>).every(isStringArray);
}

function hasValidPatterns(value: unknown): boolean {
  return Array.isArray(value) && value.every(isPatternEntry);
}

/** Runtime shape guard for the synced contract (no zod in this app). */
function assertSlotRulesContract(
  value: unknown,
): asserts value is SlotRulesContract {
  if (typeof value !== 'object' || value === null) {
    throw new Error('applySlotRules.json: expected an object');
  }
  const contract = value as Record<string, unknown>;
  if (contract.version !== 1 || !hasValidPatterns(contract.patterns)) {
    throw new Error('applySlotRules.json: unsupported contract shape');
  }
  if (!isExclusionMap(contract.slotExclusions)) {
    throw new Error('applySlotRules.json: bad slotExclusions');
  }
}

assertSlotRulesContract(slotRulesJson);

/** Ordered (normalized pattern -> canonical slot); first match wins. */
const SLOT_PATTERNS: ReadonlyArray<SlotRulePattern> = slotRulesJson.patterns;
const SLOT_EXCLUSIONS: ReadonlyMap<string, ReadonlyArray<string>> = new Map(
  Object.entries(slotRulesJson.slotExclusions),
);

// Hard denylist: social-profile links and video-presentation URLs are never
// auto-filled - the human decides (a required video means don't apply).
// Extension-local: intentionally NOT part of the shared backend contract.
const NEVER_FILL = /instagram|facebook|fbcom|video|apresentacao/i;

function isSlotExcluded(slot: string, normalized: string): boolean {
  const terms = SLOT_EXCLUSIONS.get(slot) ?? [];
  return terms.some((term) => normalized.includes(term));
}

export function matchSlot(text: string): string | null {
  const normalized = normalize(text);
  if (NEVER_FILL.test(normalized)) return null;
  for (const { pattern, slot } of SLOT_PATTERNS) {
    if (!normalized.includes(pattern)) continue;
    if (isSlotExcluded(slot, normalized)) continue;
    return slot;
  }
  return null;
}

function hasVisibleBox(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    style.visibility !== 'hidden' &&
    style.display !== 'none'
  );
}

function isVisible(element: HTMLElement): boolean {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    if (element.type === 'hidden') return false;
  }
  return hasVisibleBox(element);
}

function trimmedText(node: Element | null | undefined): string {
  return node?.textContent.trim() ?? '';
}

function labelForId(element: HTMLElement): string {
  if (!element.id) return '';
  const label = document.querySelector(
    `label[for="${CSS.escape(element.id)}"]`,
  );
  return trimmedText(label);
}

function fieldsetLegendText(element: HTMLElement): string {
  // Radio/checkbox groups: the fieldset legend is the question, while the
  // wrapping <label> only carries the option text ("Sim"/"Não").
  return trimmedText(element.closest('fieldset')?.querySelector('legend'));
}

function wrappingLabelText(element: HTMLElement): string {
  return trimmedText(element.closest('label'));
}

const LABEL_SOURCES = [
  labelForId,
  fieldsetLegendText,
  wrappingLabelText,
] as const;

function associatedLabelText(element: HTMLElement): string {
  for (const source of LABEL_SOURCES) {
    const text = source(element);
    if (text) return text;
  }
  return '';
}

function labelledByText(element: HTMLElement): string {
  const labelledBy = element.getAttribute('aria-labelledby');
  if (!labelledBy) return '';
  return labelledBy
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ')
    .trim();
}

function inputLikePlaceholder(element: HTMLElement): string {
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    return element.placeholder;
  }
  return '';
}

function nameAsLabel(element: HTMLElement): string {
  return (element.getAttribute('name') ?? '').replace(/[_-]+/g, ' ');
}

const ARIA_LABEL = 'aria-label';
const LABEL_ATTRS = [ARIA_LABEL, 'aria-labelledby'] as const;

function fieldLabel(element: HTMLElement): string {
  for (const attr of LABEL_ATTRS) {
    const resolved =
      attr === ARIA_LABEL
        ? element.getAttribute(attr)
        : labelledByText(element);
    if (resolved) return resolved;
  }
  const associated = associatedLabelText(element);
  if (associated) return associated;
  const placeholder = inputLikePlaceholder(element);
  if (placeholder) return placeholder;
  return nameAsLabel(element);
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

const FIELD_SELECTOR =
  'input, textarea, select, [role="combobox"], [contenteditable="true"]';

function isFillable(element: HTMLElement): boolean {
  const disabled =
    element.hasAttribute('disabled') ||
    element.getAttribute('aria-disabled') === 'true';
  return isVisible(element) && !disabled && classify(element) !== 'other';
}

function toDomField(element: HTMLElement): DomField {
  return {
    element,
    kind: classify(element),
    label: fieldLabel(element),
    key: element.id || element.getAttribute('name') || '',
  };
}

export function extractFields(root: ParentNode = document): DomField[] {
  const fields: DomField[] = [];
  const elements = root.querySelectorAll<HTMLElement>(FIELD_SELECTOR);
  for (const element of elements) {
    if (isFillable(element)) fields.push(toDomField(element));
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

const OPTION_SELECTOR =
  '[role="option"], [role="listbox"] li, [role="listbox"] [role="option"]';

function optionMatches(option: HTMLElement, wanted: string): boolean {
  if (!isVisible(option)) return false;
  const text = normalize(option.textContent);
  return text === wanted || text.includes(wanted) || wanted.includes(text);
}

function findMatchingOption(wanted: string): HTMLElement | null {
  const options = document.querySelectorAll<HTMLElement>(OPTION_SELECTOR);
  for (const option of options) {
    if (optionMatches(option, wanted)) return option;
  }
  return null;
}

function mouseClick(el: HTMLElement): void {
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  el.click();
}

/** Open a role=combobox dropdown and click the option matching `value`. */
async function fillCombobox(
  el: HTMLElement,
  value: string,
): Promise<'filled' | 'skipped'> {
  mouseClick(el);
  const wanted = normalize(value);
  for (let attempt = 0; attempt < COMBOBOX_MAX_TRIES; attempt += 1) {
    const option = findMatchingOption(wanted);
    if (option) {
      mouseClick(option);
      return 'filled';
    }
    await sleep(COMBOBOX_SETTLE_MS);
  }
  return 'skipped';
}

type FillOutcome = 'filled' | 'skipped' | 'failed';

function fillInputKind(
  el: HTMLInputElement,
  field: DomField,
  value: string,
): 'filled' | 'skipped' | null {
  if (el.type === 'file') return 'skipped';
  if (el.type === 'checkbox') return fillCheckbox(el, value);
  if (el.type === 'radio') return fillRadio(el, field, value);
  return null;
}

async function fillByKind(
  el: HTMLElement,
  field: DomField,
  value: string,
): Promise<'filled' | 'skipped'> {
  if (el instanceof HTMLInputElement) {
    const inputOutcome = fillInputKind(el, field, value);
    if (inputOutcome !== null) return inputOutcome;
  }
  if (el instanceof HTMLSelectElement) return fillSelect(el, value);
  if (field.kind === 'combobox') return await fillCombobox(el, value);
  return fillPlainText(el, value);
}

/** Fill one DOM field; returns a short outcome token for the report. */
export async function fillField(
  field: DomField,
  value: string,
): Promise<FillOutcome> {
  try {
    return await fillByKind(field.element, field, value);
  } catch {
    return 'failed';
  }
}

const SUBMIT_LIKE =
  /enviar|submit|finalizar|concluir|candidat|apply|send|complete/i;
const NEXT_LIKE = /pr[óo]ximo|avan[çc]ar|continuar|next|continue|seguir/i;

function isSubmitLike(element: HTMLElement): boolean {
  const text = `${element.textContent} ${element.getAttribute(ARIA_LABEL) ?? ''}`;
  return SUBMIT_LIKE.test(text);
}

const BUTTON_TEXT_ATTRS = ['value'] as const;

function controlText(el: HTMLElement): string {
  const extras = BUTTON_TEXT_ATTRS.map(
    (attr) => el.getAttribute(attr) ?? '',
  ).join(' ');
  return `${el.textContent} ${el.getAttribute(ARIA_LABEL) ?? ''} ${extras}`;
}

function isNextCandidate(el: HTMLElement): boolean {
  return isVisible(el) && !isSubmitLike(el) && NEXT_LIKE.test(controlText(el));
}

const NAV_CANDIDATE_SELECTOR =
  'button, a[role="button"], input[type="submit"], [role="button"]';

export function findNextButton(
  root: ParentNode = document,
): HTMLElement | null {
  const candidates = root.querySelectorAll<HTMLElement>(NAV_CANDIDATE_SELECTOR);
  for (const el of candidates) {
    if (isNextCandidate(el)) return el;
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
