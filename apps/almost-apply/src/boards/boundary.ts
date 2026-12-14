/**
 * Submit-boundary logic: deny-by-default verification that a page's
 * submit-limit control is identifiable before any fill permit is issued.
 * The compiled site registry lives in ./siteRegistry.
 */

import { isVisible } from '../fill/fields';
import { controlText, findNextButton } from '../fill/navigation';
import {
  SITE_REGISTRY,
  type SiteEntry,
  type SubmitBoundarySpec,
} from './siteRegistry';

/** Resolve the registry entry for a URL; null on non-application pages. */
export function resolveSiteForUrl(url: string): SiteEntry | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  for (const entry of SITE_REGISTRY) {
    const hostOk = entry.hosts.some((pattern) =>
      pattern.startsWith('.')
        ? parsed.host.endsWith(pattern)
        : parsed.host === pattern,
    );
    if (!hostOk) continue;
    if (!entry.pathPattern.test(parsed.pathname)) continue;
    return entry;
  }
  return null;
}

function copyMatcher(
  target: SubmitBoundarySpec,
  key: 'selector' | 'labelPattern',
  raw: string | undefined,
): void {
  const value = raw?.trim();
  if (value) target[key] = value;
}

/** A spec is defined only when it carries at least one matcher. */
export function normalizeSpec(
  spec: SubmitBoundarySpec | null | undefined,
): SubmitBoundarySpec | null {
  if (!spec) return null;
  const normalized: SubmitBoundarySpec = {};
  copyMatcher(normalized, 'selector', spec.selector);
  copyMatcher(normalized, 'labelPattern', spec.labelPattern);
  return Object.keys(normalized).length === 0 ? null : normalized;
}

/** True when `el` is the site's submit-limit control per the spec. */
export function isBoundaryControl(
  spec: SubmitBoundarySpec,
  el: HTMLElement,
): boolean {
  let selectorOk = true;
  if (spec.selector) {
    try {
      selectorOk = el.matches(spec.selector);
    } catch {
      selectorOk = false;
    }
  }
  let labelOk = true;
  if (spec.labelPattern) {
    try {
      labelOk = new RegExp(spec.labelPattern, 'i').test(controlText(el));
    } catch {
      labelOk = false;
    }
  }
  return selectorOk && labelOk;
}

const BOUNDARY_CANDIDATE_SELECTOR =
  'button, a[role="button"], input[type="submit"], [role="button"]';

/**
 * First visible element identified as the submit-limit control, or null.
 * Internal step of verifyPageBoundary; exported for direct unit coverage.
 * @internal
 */
export function findBoundaryControl(
  root: ParentNode,
  spec: SubmitBoundarySpec,
): HTMLElement | null {
  let candidates: HTMLElement[];
  if (spec.selector) {
    try {
      candidates = Array.from(
        root.querySelectorAll<HTMLElement>(spec.selector),
      );
    } catch {
      candidates = [];
    }
  } else {
    candidates = Array.from(
      root.querySelectorAll<HTMLElement>(BOUNDARY_CANDIDATE_SELECTOR),
    );
  }
  for (const el of candidates) {
    if (isVisible(el) && isBoundaryControl(spec, el)) return el;
  }
  return null;
}

/**
 * Positive check that the submit limit is identifiable on this page:
 * - advance-path: a classifiable way forward exists (next-like control or
 *   the boundary control itself) - covers wizards whose submit control is
 *   hidden until the final step.
 * - submit-present: the boundary control must be visible now.
 * Internal step of authorizePageFill; exported for direct unit coverage.
 * @internal
 */
export function verifyPageBoundary(
  entry: SiteEntry,
  spec: SubmitBoundarySpec,
  root: ParentNode,
): boolean {
  if (entry.verify === 'submit-present') {
    return findBoundaryControl(root, spec) !== null;
  }
  return (
    findNextButton(root, (el) => isBoundaryControl(spec, el)) !== null ||
    findBoundaryControl(root, spec) !== null
  );
}

declare const fillPermitBrand: unique symbol;

/** Opaque capability token; only issueFillPermit can mint a live one. */
export interface FillPermit {
  readonly [fillPermitBrand]: true;
  readonly siteId: string;
}

const issuedPermits = new Set<FillPermit>();

/** @internal Permit mint shared by authorizePageFill (prod path) and specs that exercise the permit gate directly. */
export function issueFillPermit(siteId: string): FillPermit {
  const permit = { siteId } as FillPermit;
  issuedPermits.add(permit);
  return permit;
}

/** Runtime membership check - `as FillPermit` forgeries are not members. */
export function isFillPermit(value: unknown): value is FillPermit {
  return (
    typeof value === 'object' &&
    value !== null &&
    issuedPermits.has(value as FillPermit)
  );
}

/** Verify the page boundary, then mint a fill permit; null = hard block. */
export function authorizePageFill(
  entry: SiteEntry,
  spec: SubmitBoundarySpec,
  root: ParentNode,
): FillPermit | null {
  if (!verifyPageBoundary(entry, spec, root)) return null;
  return issueFillPermit(entry.siteId);
}

/** Grant handed to the fill layer: permit + the spec that authorized it. */
export interface FillGrant {
  permit: FillPermit;
  spec: SubmitBoundarySpec;
}
