/**
 * DOM field discovery for the application wizard: visibility checks,
 * label resolution, kind classification, and extractFields.
 */

/** @internal The closed set of DOM field kinds extractFields can classify; specs assert membership through it. */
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

export function isVisible(element: HTMLElement): boolean {
  if (
    (element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement) &&
    element.type === 'hidden'
  ) {
    return false;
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
  // wrapping <label> only carries the option text ("Sim"/"Nao").
  return trimmedText(element.closest('fieldset')?.querySelector('legend'));
}

function wrappingLabelText(element: HTMLElement): string {
  return trimmedText(element.closest('label'));
}

function questionLabelText(container: Element): string {
  const labelEl = container.querySelector<HTMLElement>(
    '.application-label, legend',
  );
  return trimmedText(labelEl)
    .replace(/[\u2731*]+/g, '')
    .trim();
}

/** Lever renders each question in `.application-question` with the
 * question text in `.application-label`; inputs inside it may not be
 * wrapped by a <label> at all (card selects/textareas), and EEO selects
 * would otherwise inherit every option's text. */
function questionContainerLabel(element: HTMLElement): string {
  const container = element.closest('.application-question');
  return container ? questionLabelText(container) : '';
}

const LABEL_SOURCES = [
  labelForId,
  questionContainerLabel,
  fieldsetLegendText,
  wrappingLabelText,
] as const;

const OPTION_LABEL_SOURCES = [
  labelForId,
  fieldsetLegendText,
  wrappingLabelText,
] as const;

function associatedLabelText(
  element: HTMLElement,
  sources: readonly ((el: HTMLElement) => string)[],
): string {
  for (const source of sources) {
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

function fieldLabel(
  element: HTMLElement,
  sources: readonly ((el: HTMLElement) => string)[],
): string {
  for (const attr of LABEL_ATTRS) {
    const resolved =
      attr === ARIA_LABEL
        ? element.getAttribute(attr)
        : labelledByText(element);
    if (resolved) return resolved;
  }
  const associated = associatedLabelText(element, sources);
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
  const kind = classify(element);
  // Option inputs keep their per-option label (the wrapping <label> is
  // the choice text); every other control prefers the question text.
  const option = kind === 'radio' || kind === 'checkbox';
  return {
    element,
    kind,
    label: fieldLabel(element, option ? OPTION_LABEL_SOURCES : LABEL_SOURCES),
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

/**
 * Question text for a radio/checkbox option group. Option inputs only
 * carry their own choice text in the wrapping <label>, so the question
 * lives on a container-level label: Lever's `.application-label` inside
 * `li.application-question`, or a fieldset legend elsewhere.
 */
export function questionLabelForGroup(elements: HTMLElement[]): string {
  const first = elements[0];
  if (!first) return '';
  const container =
    first.closest('.application-question') ?? first.closest('fieldset');
  return container ? questionLabelText(container) : '';
}
