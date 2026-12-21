/**
 * Site registry: the compiled, per-site application boundaries. A SiteEntry
 * (hosts/path/driver/verify strategy) can never gain fill capability without
 * a shipped driver - only the SubmitBoundarySpec (which control marks the
 * limit) is user-editable via boundaryStore overrides.
 */

export interface SubmitBoundarySpec {
  /** CSS selector matching the submit-limit control. */
  selector?: string;
  /** Regex source tested against the control's text/aria-label/value. */
  labelPattern?: string;
}

type BoundaryVerify = 'advance-path' | 'submit-present';

// Tuple-derived (not a literal union) so prettier and biome agree on the
// formatting - both explode long literal unions differently. The
// scaffold-board generator splices new ids into this array.
export const SITE_DRIVER_IDS = [
  'solides',
  'greenhouse',
  'lever',
  'workable',
  'ashby',
] as const;

export type SiteDriverId = (typeof SITE_DRIVER_IDS)[number];

/** Fail loudly at content-script load when the dispatch record is missing
 * a driver for a declared board id (scaffold drift). */
export function assertDriverCoverage(
  drivers: Partial<Record<SiteDriverId, unknown>>,
): void {
  for (const id of SITE_DRIVER_IDS) {
    if (!(id in drivers)) {
      throw new Error(`almost-apply: no driver registered for '${id}'`);
    }
  }
}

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

// Single-page boards end in the same "Submit application" control.
const SUBMIT_APPLICATION_LABEL = 'submit application|submit';
const SUBMIT_PRESENT: BoundaryVerify = 'submit-present';

export const SITE_REGISTRY: readonly SiteEntry[] = [
  {
    siteId: 'solides',
    name: 'Sólides',
    hosts: ['.vagas.solides.com.br', 'vagas.solides.com.br'],
    pathPattern: /^\/curriculo/,
    driver: 'solides',
    // The wizard's last section exposes "Enviar candidatura"; intermediate
    // pages only have "Avancar". The spec identifies the limit control for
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
      labelPattern: SUBMIT_APPLICATION_LABEL,
    },
    verify: SUBMIT_PRESENT,
  },
  {
    siteId: 'lever',
    name: 'Lever',
    hosts: ['jobs.lever.co', 'jobs.eu.lever.co'],
    // Apply forms live at /{company}/{postingId}/apply; the posting page
    // itself carries no form and must stay inert.
    pathPattern: /\/apply\/?$/,
    driver: 'lever',
    // Inspected jobs.lever.co/leverdemo31341/.../apply (2026-12-06): the
    // form ends in <button id="btn-submit" type="button">Submit
    // application</button> - JS-handled, NOT type="submit", so the spec
    // names the control explicitly.
    defaultSpec: {
      selector: '#btn-submit, [data-qa="btn-submit"]',
      labelPattern: SUBMIT_APPLICATION_LABEL,
    },
    verify: SUBMIT_PRESENT,
  },
  {
    siteId: 'workable',
    name: 'Workable',
    hosts: ['apply.workable.com'],
    // Apply form lives at /j/{shortcode}/apply/ (optional /{account}
    // prefix); the posting page itself carries no form and stays inert.
    pathPattern: /\/j\/[^/]+\/apply\/?$/,
    driver: 'workable',
    // Inspected apply.workable.com/huggingface/j/81B46579FE/apply/
    // (2026-12-07, markup mirrored from the live form): the form ends in
    // <button data-ui="apply-button" type="submit">Submit application
    // </button> after a hidden #turnstile-container div.
    defaultSpec: {
      selector: '[data-ui="apply-button"]',
      labelPattern: SUBMIT_APPLICATION_LABEL,
    },
    verify: SUBMIT_PRESENT,
  },
  {
    siteId: 'ashby',
    name: 'Ashby',
    hosts: ['jobs.ashbyhq.com'],
    // Apply form lives at /{org}/{jobId}/application; the posting page
    // itself only carries the Overview tab and must stay inert.
    pathPattern: /\/application\/?$/,
    driver: 'ashby',
    // Inspected jobs.ashbyhq.com/openai/.../application (2026-12-21, live
    // DOM): single-page form fetched async after document_idle, ends in
    // <button type="submit">Submit Application</button>.
    defaultSpec: {
      selector: 'button[type="submit"]',
      labelPattern: SUBMIT_APPLICATION_LABEL,
    },
    verify: SUBMIT_PRESENT,
  },
];
