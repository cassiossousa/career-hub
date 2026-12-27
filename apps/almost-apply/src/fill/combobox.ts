/**
 * role=combobox dropdown filling: open the control, type the wanted
 * value so async option lists fetch, then click the matching option.
 */

import { isVisible } from './fields';
import { setNativeValue } from './nativeValue';
import { normalize } from './normalize';
import { bestOptionIndex } from './optionMatch';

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

function findMatchingOption(
  wanted: string,
  rawValue: string,
): HTMLElement | null {
  const options = Array.from(
    document.querySelectorAll<HTMLElement>(OPTION_SELECTOR),
  ).filter(isVisible);
  for (const option of options) {
    if (optionMatches(option, wanted)) return option;
  }
  // Token-overlap fallback for answers the substring pass misses
  // ("Homem cis" vs a "Cisgenero" option).
  const index = bestOptionIndex(
    options.map((option) => option.textContent),
    rawValue,
  );
  return index >= 0 ? (options[index] ?? null) : null;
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
export async function fillCombobox(
  el: HTMLElement,
  value: string,
): Promise<'filled' | 'skipped'> {
  mouseClick(el);
  typeIntoCombobox(el, value);
  const wanted = normalize(value);
  for (let attempt = 0; attempt < COMBOBOX_MAX_TRIES; attempt += 1) {
    const option = findMatchingOption(wanted, value);
    if (option) {
      mouseClick(option);
      return 'filled';
    }
    await sleep(COMBOBOX_SETTLE_MS);
  }
  return 'skipped';
}
