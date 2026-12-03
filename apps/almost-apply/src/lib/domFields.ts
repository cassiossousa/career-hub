/**
 * DOM field discovery for the application wizard: visibility checks,
 * label resolution, kind classification, and extractFields.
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
