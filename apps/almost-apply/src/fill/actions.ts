/**
 * Per-kind fill actions for DomField elements: native value setters,
 * checkbox/radio/select matching, contenteditable, and role=combobox
 * dropdowns. Everything dispatches real input/change events so framework
 * listeners observe the write.
 */

import type { FillPermit } from '../boards/boundary';
import { isFillPermit } from '../boards/boundary';
import type { DomField } from './fields';
import { isVisible } from './fields';
import { normalize } from './normalize';

export const FILL_OUTCOMES = [
  'filled',
  'skipped',
  'failed',
  'blocked',
] as const;
export type FillOutcome = (typeof FILL_OUTCOMES)[number];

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
    options.find((opt) => {
      const optionText = normalize(opt.text);
      const isForwardMatch = optionText.includes(wanted);
      const isReverseMatch = wanted.includes(optionText);
      return isForwardMatch || isReverseMatch;
    });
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

const COMBOBOX_SETTLE_MS = 150;
const COMBOBOX_MAX_TRIES = 20;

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

/**
 * Type the wanted value into a combobox's inner text input so async
 * dropdowns (react-select, Google-Places-backed selects) fetch and render
 * matching options. No-op for div-based comboboxes without an input.
 */
function typeIntoCombobox(el: HTMLElement, value: string): void {
  const input =
    el instanceof HTMLInputElement
      ? el
      : el.querySelector<HTMLInputElement>('input');
  if (
    input &&
    (input.type === 'text' || input.type === 'search' || input.type === '')
  ) {
    setNativeValue(input, value);
  }
}

/** Open a role=combobox dropdown and click the option matching `value`. */
async function fillCombobox(
  el: HTMLElement,
  value: string,
): Promise<'filled' | 'skipped'> {
  mouseClick(el);
  typeIntoCombobox(el, value);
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

function optionTexts(field: DomField): string[] {
  const el = field.element;
  const value = el instanceof HTMLInputElement ? el.value : '';
  return [value, field.label].map(normalize).filter((t) => t.length > 0);
}

/** 'exact' when a candidate equals the wanted text, 'fuzzy' on substring. */
function optionHit(field: DomField, wanted: string): 'exact' | 'fuzzy' | null {
  const candidates = optionTexts(field);
  if (candidates.some((candidate) => candidate === wanted)) return 'exact';
  if (
    candidates.some(
      (candidate) => candidate.includes(wanted) || wanted.includes(candidate),
    )
  ) {
    return 'fuzzy';
  }
  return null;
}

/**
 * Fill a radio/checkbox group that shares one `name` (Lever cards[],
 * EEO multiple-choice). The resolved answer is question-level: checkboxes
 * resolve each comma-separated part to its best option (exact text wins,
 * otherwise the first fuzzy match in DOM order), radios take the first
 * option matching the whole value. Returns 'skipped' when nothing
 * matches so the report stays honest.
 */
export async function fillOptionGroup(
  members: DomField[],
  value: string,
  permit: FillPermit,
): Promise<FillOutcome> {
  if (!isFillPermit(permit)) return 'blocked';
  try {
    const isCheckbox = members.every(
      (member) =>
        member.element instanceof HTMLInputElement &&
        member.element.type === 'checkbox',
    );
    const wantedParts = isCheckbox
      ? value
          .split(',')
          .map((part) => part.trim())
          .filter((part) => part.length > 0)
      : [value.trim()].filter((part) => part.length > 0);
    if (wantedParts.length === 0) return 'skipped';
    const checked = new Set<DomField>();
    for (const part of wantedParts) {
      const wanted = normalize(part);
      if (!wanted) continue;
      let targets = members.filter((m) => optionHit(m, wanted) === 'exact');
      if (targets.length === 0) {
        const fuzzy = members.find((m) => optionHit(m, wanted) === 'fuzzy');
        targets = fuzzy ? [fuzzy] : [];
      }
      for (const member of targets) {
        if (checked.has(member)) continue;
        const el = member.element;
        if (!(el instanceof HTMLInputElement)) continue;
        el.checked = true;
        el.dispatchEvent(new Event('change', { bubbles: true }));
        checked.add(member);
      }
      if (!isCheckbox) break;
    }
    return checked.size > 0 ? 'filled' : 'skipped';
  } catch {
    return 'failed';
  }
}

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
  if (field.kind === 'combobox') {
    const outcome = await fillCombobox(el, value);
    return outcome;
  }
  return fillPlainText(el, value);
}

/**
 * Fill one DOM field; returns a short outcome token for the report.
 * Hard gate: without a live FillPermit (minted only after the site's
 * submit boundary verifies) this performs zero DOM writes.
 */
export async function fillField(
  field: DomField,
  value: string,
  permit: FillPermit,
): Promise<FillOutcome> {
  if (!isFillPermit(permit)) return 'blocked';
  try {
    return await fillByKind(field.element, field, value);
  } catch {
    return 'failed';
  }
}
