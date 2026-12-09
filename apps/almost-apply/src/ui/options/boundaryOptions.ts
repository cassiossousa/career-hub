/**
 * Options-page logic for per-site submit boundaries: draft <-> spec
 * conversion, validation, and storage flows. Pure functions stay DOM-light
 * so specs can exercise them under jsdom.
 */

import { normalizeSpec } from '../../boards/boundary';
import {
  clearBoundaryOverride,
  getBoundaryOverrides,
  saveBoundaryOverride,
} from '../../boards/boundaryStore';
import {
  SITE_REGISTRY,
  type SiteEntry,
  type SubmitBoundarySpec,
} from '../../boards/siteRegistry';

export interface BoundaryDraft {
  selector: string;
  labelPattern: string;
}

type BoundarySource = 'default' | 'override' | 'none';

export interface BoundarySiteState {
  entry: SiteEntry;
  /** Effective spec after overrides; null means autofill is blocked. */
  spec: SubmitBoundarySpec | null;
  source: BoundarySource;
  /** Editable field values (override spec, else compiled default). */
  draft: BoundaryDraft;
}

/** @public - exported for specs; used internally by load/saveBoundaryDraft. */
export function draftFromSpec(
  spec: SubmitBoundarySpec | null | undefined,
): BoundaryDraft {
  return {
    selector: spec?.selector ?? '',
    labelPattern: spec?.labelPattern ?? '',
  };
}

/** @public - exported for specs; used internally by saveBoundaryDraft. */
export function specFromDraft(draft: BoundaryDraft): SubmitBoundarySpec {
  const selector = draft.selector.trim();
  const labelPattern = draft.labelPattern.trim();
  return {
    ...(selector ? { selector } : {}),
    ...(labelPattern ? { labelPattern } : {}),
  };
}

/** Returns an error message, or null when the draft is valid. An entirely
 * empty draft is valid - it disables autofill for the site. * @public - exported for specs; used internally by saveBoundaryDraft.
 */
export function validateBoundaryDraft(draft: BoundaryDraft): string | null {
  const selector = draft.selector.trim();
  const labelPattern = draft.labelPattern.trim();
  if (selector) {
    try {
      document.createElement('div').querySelector(selector);
    } catch {
      return `Invalid CSS selector: ${selector}`;
    }
  }
  if (labelPattern) {
    try {
      // Probe-compile; throws on invalid patterns, result unused.
      new RegExp(labelPattern).test('');
    } catch {
      return `Invalid label pattern (regex): ${labelPattern}`;
    }
  }
  return null;
}

export async function listBoundaryStates(): Promise<BoundarySiteState[]> {
  const overrides = await getBoundaryOverrides();
  return SITE_REGISTRY.map((entry) => {
    const hasOverride = Object.hasOwn(overrides, entry.siteId);
    const raw = hasOverride ? overrides[entry.siteId] : entry.defaultSpec;
    const spec = normalizeSpec(raw);
    return {
      entry,
      spec,
      source: spec ? (hasOverride ? 'override' : 'default') : 'none',
      draft: draftFromSpec(raw),
    };
  });
}

interface BoundarySaved {
  kind: 'saved';
}

interface BoundaryInvalid {
  kind: 'invalid';
  error: string;
}

export type BoundarySaveResult = BoundarySaved | BoundaryInvalid;

export async function saveBoundaryDraft(
  siteId: string,
  draft: BoundaryDraft,
): Promise<BoundarySaveResult> {
  const error = validateBoundaryDraft(draft);
  if (error) return { kind: 'invalid', error };
  await saveBoundaryOverride(siteId, specFromDraft(draft));
  return { kind: 'saved' };
}

export async function resetBoundaryDraft(siteId: string): Promise<void> {
  await clearBoundaryOverride(siteId);
}
