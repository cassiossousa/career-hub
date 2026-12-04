/**
 * Wizard navigation for the Sólides application flow: next-page detection
 * and login-wall detection. Houses the never-submit invariant -
 * findNextButton excludes submit-like controls by design.
 */

import { isVisible } from './domFields';

const ARIA_LABEL = 'aria-label';
const SUBMIT_LIKE =
  /enviar|submit|finalizar|concluir|candidat|apply|send|complete/i;
const NEXT_LIKE = /pr[óo]ximo|avan[çc]ar|continuar|next|continue|seguir/i;

function isSubmitLike(element: HTMLElement): boolean {
  const text = `${element.textContent} ${element.getAttribute(ARIA_LABEL) ?? ''}`;
  return SUBMIT_LIKE.test(text);
}

const BUTTON_TEXT_ATTRS = ['value'] as const;

export function controlText(el: HTMLElement): string {
  const extras = BUTTON_TEXT_ATTRS.map(
    (attr) => el.getAttribute(attr) ?? '',
  ).join(' ');
  return `${el.textContent} ${el.getAttribute(ARIA_LABEL) ?? ''} ${extras}`;
}

function isNextCandidate(
  el: HTMLElement,
  exclude?: (el: HTMLElement) => boolean,
): boolean {
  return (
    isVisible(el) &&
    !isSubmitLike(el) &&
    !(exclude?.(el) ?? false) &&
    NEXT_LIKE.test(controlText(el))
  );
}

const NAV_CANDIDATE_SELECTOR =
  'button, a[role="button"], input[type="submit"], [role="button"]';

export function findNextButton(
  root: ParentNode = document,
  exclude?: (el: HTMLElement) => boolean,
): HTMLElement | null {
  const candidates = root.querySelectorAll<HTMLElement>(NAV_CANDIDATE_SELECTOR);
  for (const el of candidates) {
    if (isNextCandidate(el, exclude)) return el;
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
