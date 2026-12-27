/**
 * Per-kind fill actions for DomField elements: native value setters,
 * checkbox/radio/select matching, contenteditable, and role=combobox
 * dropdowns (in combobox.ts). Everything dispatches real input/change
 * events so framework listeners observe the write.
 */

import type { FillPermit } from '../boards/boundary';
import { isFillPermit } from '../boards/boundary';
import { fillCombobox } from './combobox';
import type { DomField } from './fields';
import { setNativeValue } from './nativeValue';
import { normalize } from './normalize';
import { bestOptionIndex } from './optionMatch';

/** @internal canonical fill-outcome vocabulary; FillOutcome derives from it and specs assert the closed set through it. */
export const FILL_OUTCOMES = [
  'filled',
  'skipped',
  'failed',
  'blocked',
] as const;
export type FillOutcome = (typeof FILL_OUTCOMES)[number];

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

// Last resort for answers like "Homem cis" vs "Cisgenero"/"Man": token
// overlap picks a unique best option or gives up (-1).
function tokenFallbackOption(
  options: readonly HTMLOptionElement[],
  value: string,
): HTMLOptionElement | undefined {
  const index = bestOptionIndex(
    options.map((opt) => opt.text),
    value,
  );
  return index >= 0 ? options[index] : undefined;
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
    }) ??
    tokenFallbackOption(options, value);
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

function optionTexts(field: DomField): string[] {
  const el = field.element;
  const value = el instanceof HTMLInputElement ? el.value : '';
  return [value, field.label].map(normalize).filter((t) => t.length > 0);
}

function optionTextsOverlap(candidate: string, wanted: string): boolean {
  const isForwardMatch = candidate.includes(wanted);
  const isReverseMatch = wanted.includes(candidate);
  return isForwardMatch || isReverseMatch;
}

/** 'exact' when a candidate equals the wanted text, 'fuzzy' on substring. */
function optionHit(field: DomField, wanted: string): 'exact' | 'fuzzy' | null {
  const candidates = optionTexts(field);
  if (candidates.some((candidate) => candidate === wanted)) return 'exact';
  if (candidates.some((candidate) => optionTextsOverlap(candidate, wanted))) {
    return 'fuzzy';
  }
  return null;
}

/** Exact-text matches win; otherwise the first fuzzy match in DOM order. */
function matchingMembers(members: DomField[], wanted: string): DomField[] {
  const exact = members.filter((m) => optionHit(m, wanted) === 'exact');
  if (exact.length > 0) return exact;
  const fuzzy = members.find((m) => optionHit(m, wanted) === 'fuzzy');
  return fuzzy ? [fuzzy] : [];
}

function checkMember(member: DomField, checked: Set<DomField>): void {
  if (checked.has(member)) return;
  const el = member.element;
  if (!(el instanceof HTMLInputElement)) return;
  el.checked = true;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  checked.add(member);
}

function checkMatchingParts(
  members: DomField[],
  parts: string[],
  checked: Set<DomField>,
): void {
  for (const part of parts) {
    const wanted = normalize(part);
    if (!wanted) continue;
    for (const member of matchingMembers(members, wanted)) {
      checkMember(member, checked);
    }
  }
}

/**
 * Fill a radio/checkbox group that shares one `name` (Lever cards[],
 * EEO multiple-choice). The resolved answer is question-level: checkboxes
 * resolve each comma-separated part to its best option (exact text wins,
 * otherwise the first fuzzy match in DOM order), radios take the first
 * option matching the whole value. Returns 'skipped' when nothing
 * matches so the report stays honest.
 */
export function fillOptionGroup(
  members: DomField[],
  value: string,
  permit: FillPermit,
): FillOutcome {
  if (!isFillPermit(permit)) return 'blocked';
  try {
    const isCheckbox = members.every(
      (member) =>
        member.element instanceof HTMLInputElement &&
        member.element.type === 'checkbox',
    );
    const rawParts = isCheckbox ? value.split(',') : [value];
    const parts = rawParts.map((part) => part.trim());
    if (parts.every((part) => part.length === 0)) return 'skipped';
    const checked = new Set<DomField>();
    checkMatchingParts(members, parts, checked);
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
