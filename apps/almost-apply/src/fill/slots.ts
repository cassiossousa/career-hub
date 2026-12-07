/**
 * Canonical-slot matching for form field labels.
 *
 * Slot rules come from the shared contract owned by job-tracker-api
 * (`domain/apply_slot_rules.json`, mirrored to `rules.json` by
 * `scripts/sync-slot-rules.mjs`). The only extension-local addition is the
 * NEVER_FILL social denylist.
 */

import slotRulesJson from './rules.json';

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
    throw new Error('rules.json: expected an object');
  }
  const contract = value as Record<string, unknown>;
  if (contract.version !== 1 || !hasValidPatterns(contract.patterns)) {
    throw new Error('rules.json: unsupported contract shape');
  }
  if (!isExclusionMap(contract.slotExclusions)) {
    throw new Error('rules.json: bad slotExclusions');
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

/**
 * Normalized blob plus the offset where each word starts. Mirrors
 * `apply_answer_slots._norm_with_word_starts` in job-tracker-api: patterns
 * must begin on a word boundary (so `city` cannot match inside
 * `ethnicity` or `capacity`) but may end mid-word so prefixed forms still
 * resolve (`sex` -> `sexo`, `email` -> `emails`).
 */
function normalizeWithWordStarts(value: string): {
  text: string;
  starts: ReadonlySet<number>;
} {
  const stripped = value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const tokens = stripped.split(/[^a-z0-9]+/).filter((t) => t.length > 0);
  const starts = new Set<number>();
  let text = '';
  for (const token of tokens) {
    starts.add(text.length);
    text += token;
  }
  return { text, starts };
}

function patternHits(
  pattern: string,
  text: string,
  starts: ReadonlySet<number>,
): boolean {
  let index = text.indexOf(pattern);
  while (index !== -1) {
    if (starts.has(index)) return true;
    index = text.indexOf(pattern, index + 1);
  }
  return false;
}

export function matchSlot(text: string): string | null {
  const { text: normalized, starts } = normalizeWithWordStarts(text);
  if (NEVER_FILL.test(normalized)) return null;
  for (const { pattern, slot } of SLOT_PATTERNS) {
    if (!patternHits(pattern, normalized, starts)) continue;
    if (isSlotExcluded(slot, normalized)) continue;
    return slot;
  }
  return null;
}
