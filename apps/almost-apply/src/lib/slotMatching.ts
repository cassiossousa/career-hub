/**
 * Canonical-slot matching for form field labels.
 *
 * Slot rules come from the shared contract owned by job-tracker-api
 * (`domain/apply_slot_rules.json`, mirrored to `applySlotRules.json` by
 * `scripts/sync-slot-rules.mjs`). The only extension-local addition is the
 * NEVER_FILL social denylist.
 */

import slotRulesJson from './applySlotRules.json';
import { normalize } from './textNormalize';

interface SlotRulePattern {
  pattern: string;
  slot: string;
}

interface SlotRulesContract {
  version: number;
  patterns: SlotRulePattern[];
  slotExclusions: Record<string, string[]>;
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function isPatternEntry(value: unknown): value is SlotRulePattern {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.pattern === 'string' && typeof entry.slot === 'string';
}

function isExclusionMap(value: unknown): value is Record<string, string[]> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.values(value as Record<string, unknown>).every(isStringArray);
}

function hasValidPatterns(value: unknown): boolean {
  return Array.isArray(value) && value.every(isPatternEntry);
}

/** Runtime shape guard for the synced contract (no zod in this app). */
function assertSlotRulesContract(
  value: unknown,
): asserts value is SlotRulesContract {
  if (typeof value !== 'object' || value === null) {
    throw new Error('applySlotRules.json: expected an object');
  }
  const contract = value as Record<string, unknown>;
  if (contract.version !== 1 || !hasValidPatterns(contract.patterns)) {
    throw new Error('applySlotRules.json: unsupported contract shape');
  }
  if (!isExclusionMap(contract.slotExclusions)) {
    throw new Error('applySlotRules.json: bad slotExclusions');
  }
}

assertSlotRulesContract(slotRulesJson);

/** Ordered (normalized pattern -> canonical slot); first match wins. */
const SLOT_PATTERNS: ReadonlyArray<SlotRulePattern> = slotRulesJson.patterns;
const SLOT_EXCLUSIONS: ReadonlyMap<string, ReadonlyArray<string>> = new Map(
  Object.entries(slotRulesJson.slotExclusions),
);

// Hard denylist: social-profile links and video-presentation URLs are never
// auto-filled - the human decides (a required video means don't apply).
// Extension-local: intentionally NOT part of the shared backend contract.
const NEVER_FILL = /instagram|facebook|fbcom|video|apresentacao/i;

function isSlotExcluded(slot: string, normalized: string): boolean {
  const terms = SLOT_EXCLUSIONS.get(slot) ?? [];
  return terms.some((term) => normalized.includes(term));
}

export function matchSlot(text: string): string | null {
  const normalized = normalize(text);
  if (NEVER_FILL.test(normalized)) return null;
  for (const { pattern, slot } of SLOT_PATTERNS) {
    if (!normalized.includes(pattern)) continue;
    if (isSlotExcluded(slot, normalized)) continue;
    return slot;
  }
  return null;
}
