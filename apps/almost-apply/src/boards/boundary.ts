/**
 * Submit-boundary registry: the explicit, per-site definition of where an
 * application ends and submission begins. Deny-by-default - a site with no
 * effective SubmitBoundarySpec is hard-blocked: no fill permit is ever
 * issued and the fill primitives refuse every DOM write.
 *
 * SiteEntry (hosts/path/driver/verify strategy) is compiled - a site can
 * never gain fill capability without a shipped driver. Only the
 * SubmitBoundarySpec (which control marks the limit) is user-editable via
 * boundaryStore overrides.
 */

import { isVisible } from '../fill/fields';
import { controlText, findNextButton } from '../fill/navigation';

export interface SubmitBoundarySpec {
  /** CSS selector matching the submit-limit control. */
  selector?: string;
  /** Regex source tested against the control's text/aria-label/value. */
  labelPattern?: string;
}

type BoundaryVerify = 'advance-path' | 'submit-present';

export type SiteDriverId = 'solides' | 'greenhouse';

export interface SiteEntry {
  siteId: string;
  /** Human-facing site name for the options UI. */
  name: string;
  /** Suffix patterns (leading dot) or exact hosts matched against location.host. */
  hosts: string[];
  /** Regex tested against location.pathname. */
  pathPattern: RegExp;
  driver: SiteDriverId;
  /** Ships enabled; null means the site stays blocked until the user defines a spec. */
  defaultSpec: SubmitBoundarySpec | null;
  verify: BoundaryVerify;
}

/** What the dispatcher hands every board driver. */
export interface DriverContext {
  entry: SiteEntry;
  spec: SubmitBoundarySpec;
}

export const SITE_REGISTRY: readonly SiteEntry[] = [
  {
    siteId: 'solides',
    name: 'Sólides',
    hosts: ['.vagas.solides.com.br', 'vagas.solides.com.br'],
    pathPattern: /^\/curriculo/,
    driver: 'solides',
    // The wizard's last section exposes "Enviar candidatura"; intermediate
    // pages only have "Avançar". The spec identifies the limit control for
    // exclusion/verification - advance-path verify covers early pages.
    defaultSpec: {
      labelPattern: 'enviar|candidat|finalizar|concluir|submit',
    },
    verify: 'advance-path',
  },
  {
    siteId: 'greenhouse',
    name: 'Greenhouse',
    hosts: ['job-boards.greenhouse.io', 'boards.greenhouse.io'],
    pathPattern: /\/jobs\//,
    driver: 'greenhouse',
    // Real board form ends in <button type="submit">Submit application</button>.
    defaultSpec: {
      selector: 'button[type="submit"], input[type="submit"]',
      labelPattern: 'submit application|submit',
    },
    verify: 'submit-present',
  },
];

function hostMatches(hosts: readonly string[], host: string): boolean {
  return hosts.some((pattern) =>
    pattern.startsWith('.') ? host.endsWith(pattern) : host === pattern,
  );
}

/** Resolve the registry entry for a URL; null on non-application pages. */
export function resolveSiteForUrl(url: string): SiteEntry | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  for (const entry of SITE_REGISTRY) {
    if (!hostMatches(entry.hosts, parsed.host)) continue;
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

function labelMatches(spec: SubmitBoundarySpec, el: HTMLElement): boolean {
  if (!spec.labelPattern) return true;
  try {
    return new RegExp(spec.labelPattern, 'i').test(controlText(el));
  } catch {
    return false;
  }
}

function selectorMatches(spec: SubmitBoundarySpec, el: HTMLElement): boolean {
  if (!spec.selector) return true;
  try {
    return el.matches(spec.selector);
  } catch {
    return false;
  }
}

/** True when `el` is the site's submit-limit control per the spec. */
export function isBoundaryControl(
  spec: SubmitBoundarySpec,
  el: HTMLElement,
): boolean {
  return selectorMatches(spec, el) && labelMatches(spec, el);
}

const BOUNDARY_CANDIDATE_SELECTOR =
  'button, a[role="button"], input[type="submit"], [role="button"]';

function boundaryCandidates(root: ParentNode, spec: SubmitBoundarySpec) {
  if (spec.selector) {
    try {
      return Array.from(root.querySelectorAll<HTMLElement>(spec.selector));
    } catch {
      return [] as HTMLElement[];
    }
  }
  return Array.from(
    root.querySelectorAll<HTMLElement>(BOUNDARY_CANDIDATE_SELECTOR),
  );
}

/** First visible element identified as the submit-limit control, or null. */
export function findBoundaryControl(
  root: ParentNode,
  spec: SubmitBoundarySpec,
): HTMLElement | null {
  for (const el of boundaryCandidates(root, spec)) {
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
