/**
 * Storage-backed submit-boundary overrides (`almostApply.boundaries` in
 * storage.local). An override replaces the site's compiled defaultSpec;
 * saving an empty spec disables the site entirely (normalizeSpec -> null
 * -> every layer hard-blocks). Deleting the key restores the default.
 */

import { browser } from 'wxt/browser';
import { normalizeSpec } from './boundary';
import type { SiteEntry, SubmitBoundarySpec } from './siteRegistry';

/** @internal Storage key for the almostApply.boundaries override map; specs seed overrides through it. */
export const BOUNDARIES_KEY = 'almostApply.boundaries';

export type BoundaryOverrides = Record<string, SubmitBoundarySpec>;

function isSpecValue(value: unknown): value is SubmitBoundarySpec {
  return typeof value === 'object' && value !== null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function getBoundaryOverrides(): Promise<BoundaryOverrides> {
  const stored =
    await browser.storage.local.get<Record<string, unknown>>(BOUNDARIES_KEY);
  const raw = stored[BOUNDARIES_KEY];
  if (!isRecord(raw)) return {};
  const overrides: BoundaryOverrides = {};
  for (const [siteId, value] of Object.entries(raw)) {
    if (isSpecValue(value)) overrides[siteId] = value;
  }
  return overrides;
}

/** Effective spec: stored override wins (even an empty one = disabled),
 * otherwise the compiled default. Null means hard-blocked. */
export function effectiveSpec(
  entry: SiteEntry,
  overrides: BoundaryOverrides,
): SubmitBoundarySpec | null {
  if (Object.hasOwn(overrides, entry.siteId)) {
    return normalizeSpec(overrides[entry.siteId]);
  }
  return normalizeSpec(entry.defaultSpec);
}

export async function saveBoundaryOverride(
  siteId: string,
  spec: SubmitBoundarySpec,
): Promise<void> {
  const overrides = await getBoundaryOverrides();
  overrides[siteId] = spec;
  await browser.storage.local.set({ [BOUNDARIES_KEY]: overrides });
}

export async function clearBoundaryOverride(siteId: string): Promise<void> {
  const overrides = await getBoundaryOverrides();
  if (!Object.hasOwn(overrides, siteId)) return;
  const remaining = Object.fromEntries(
    Object.entries(overrides).filter(([key]) => key !== siteId),
  );
  await browser.storage.local.set({ [BOUNDARIES_KEY]: remaining });
}
