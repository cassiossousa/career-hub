/**
 * Sub-file mutation-range splitting for heavy files. Stryker's
 * `--mutate file:startLine:startCol-endLine[:endCol]` only mutates mutants
 * fully inside a range, so a file too heavy for one shard is cut at
 * positions no mutant span crosses. Shared by
 * mutation-shard-weights.mjs (emits committed ranges) and
 * mutation-shards.mjs (trusts them only while the source hash matches).
 */
import { createHash } from 'node:crypto';

// Range splitting: a file heavier than RANGE_SPLIT_MIN_WEIGHT becomes the
// shard long pole (whole files are indivisible to LPT), so it is cut into
// ~RANGE_TARGET_WEIGHT parts. MAX_RANGE_PARTS bounds the --mutate list.
// Weights are measured mutant durations in ms - a ~20min file is heavy
// enough to pin a shard, ~10min parts keep LPT granularity honest.
export const RANGE_SPLIT_MIN_WEIGHT = 1_200_000;
const RANGE_TARGET_WEIGHT = 600_000;
const MAX_RANGE_PARTS = 12;

// Ranges are line/column positions into the reported source - any edit
// that shifts mutant lines silently drops mutants at shard time. The hash
// lets mutation-shards.mjs detect drift and fall back to the whole file.
// EOL is normalized: CI checkouts and local working copies disagree on CRLF.
export function sourceHash(source) {
  return typeof source === 'string'
    ? createHash('sha1').update(source.replaceAll('\r\n', '\n')).digest('hex')
    : null;
}

// Positions are (line, column) tuples in the report's 0-indexed space -
// the same space Stryker's range syntax filters on (it only converts the
// line to 1-indexed). keyOf flattens a position for sorting/distance;
// columns are line-local char offsets, far below 1e6 on any real source.
const POS_KEY_STRIDE = 1e6;
const keyOf = (pos) => pos.line * POS_KEY_STRIDE + pos.col;
const keyToPos = (key) => ({
  line: Math.floor(key / POS_KEY_STRIDE),
  col: key % POS_KEY_STRIDE,
});
const FILE_START_KEY = keyOf({ line: 0, col: 0 });
const eofKeyOf = (loc) => keyOf({ line: loc, col: 0 });

function finitePosition(pos) {
  if (!Number.isFinite(pos?.line) || !Number.isFinite(pos?.column)) {
    return null;
  }
  return { line: pos.line, col: pos.column };
}

function clampedEnd(end, loc) {
  return end.line >= loc ? { line: loc, col: 0 } : end;
}

function orderedSpan(s, end, loc) {
  if (s === null || end === null) return null;
  const e = clampedEnd(end, loc);
  if (keyOf(e) < keyOf(s) || s.line >= loc) return null;
  return { start: s, end: e };
}

function mutantSpan(mutant, loc) {
  const location = mutant?.location ?? {};
  return orderedSpan(
    finitePosition(location.start),
    finitePosition(location.end),
    loc,
  );
}

// Mutants without a provable span cannot constrain boundaries; their
// weight lands in the first part instead.
function placedSpans(weighted, loc) {
  const placed = [];
  let unplacedWeight = 0;
  for (const { mutant, weight } of weighted) {
    const span = mutantSpan(mutant, loc);
    if (span === null) {
      unplacedWeight += weight;
    } else {
      placed.push({ ...span, weight });
    }
  }
  return { placed, unplacedWeight };
}

// Cut candidates: every line start plus every mutant boundary. Cumulative
// weight only changes at mutant starts, so these suffice for balancing.
function candidateKeys(placed, loc) {
  const keys = new Set();
  for (let line = 0; line <= loc; line += 1) {
    keys.add(keyOf({ line, col: 0 }));
  }
  for (const p of placed) {
    keys.add(keyOf(p.start));
    keys.add(keyOf(p.end));
  }
  return [...keys].toSorted((a, b) => a - b);
}

// A cut C is safe iff no mutant satisfies start < C < end - endpoints are
// valid because ranges are closed intervals sharing boundary points.
function safeCutKeys(keys, placed) {
  return keys.filter(
    (key) => !placed.some((p) => keyOf(p.start) < key && key < keyOf(p.end)),
  );
}

function cumulativeStarts(placed, unplacedWeight) {
  const byStart = placed.toSorted(
    (a, b) => keyOf(a.start) - keyOf(b.start) || keyOf(a.end) - keyOf(b.end),
  );
  const cumulative = [];
  let running = unplacedWeight;
  for (const p of byStart) {
    running += p.weight;
    cumulative.push(running);
  }
  return { byStart, cumulative };
}

function idealCutKey(target, byStart, cumulative, eofKey) {
  const idx = cumulative.findIndex((cum) => cum >= target);
  return idx === -1 ? eofKey : keyOf(byStart[Math.max(0, idx)].start);
}

function nearestSafeCut(safeKeys, idealKey, floorKey) {
  let best = -1;
  for (const key of safeKeys) {
    if (key <= floorKey) continue;
    if (best === -1 || Math.abs(key - idealKey) < Math.abs(best - idealKey)) {
      best = key;
    }
  }
  return best;
}

// Each equal-weight target picks the safe cut nearest the position where
// cumulative weight crosses it, always advancing past the last pick.
function chooseCuts({
  safeKeys,
  byStart,
  cumulative,
  totalWeight,
  partCount,
  loc,
}) {
  const startKey = FILE_START_KEY;
  const eofKey = eofKeyOf(loc);
  const cuts = [];
  for (let i = 1; i < partCount; i += 1) {
    const target = (totalWeight * i) / partCount;
    const idealKey = idealCutKey(target, byStart, cumulative, eofKey);
    const floorKey = cuts.length === 0 ? startKey : cuts.at(-1);
    const best = nearestSafeCut(safeKeys, idealKey, floorKey);
    if (best === -1) break;
    cuts.push(best);
  }
  return cuts;
}

function partIndex(cuts, key) {
  let lo = 0;
  let hi = cuts.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cuts[mid] <= key) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// Fold mutant-free slivers into a neighbor: an empty range would be a
// no-op --mutate target, and every emitted part must carry weight.
function mergeEmptyParts(parts) {
  const merged = [];
  for (const part of parts) {
    const last = merged.at(-1);
    if (part.weight === 0 && last !== undefined) {
      last.end = part.end;
    } else {
      merged.push(part);
    }
  }
  return dropLeadingEmpty(merged);
}

function dropLeadingEmpty(merged) {
  if (merged.length > 1 && merged[0].weight === 0) {
    merged[1].start = merged[0].start;
    merged.shift();
  }
  return merged.length > 1 ? merged : null;
}

function assignPartWeights(cuts, placed, unplacedWeight, loc) {
  const bounds = [FILE_START_KEY, ...cuts, eofKeyOf(loc)];
  const parts = bounds.slice(0, -1).map((bound, i) => ({
    start: keyToPos(bound),
    end: keyToPos(bounds[i + 1]),
    weight: 0,
  }));
  // A mutant belongs to the part its start falls in - safe cuts guarantee
  // its whole span stays inside that part.
  for (const p of placed) {
    parts[partIndex(cuts, keyOf(p.start))].weight += p.weight;
  }
  parts[0].weight += unplacedWeight;
  return mergeEmptyParts(parts);
}

/**
 * Splits a heavy file into weight-balanced `--mutate` ranges in
 * 0-indexed positions, or null when fewer than two parts can be cut.
 * Ranges are closed position intervals sharing boundary points; a mutant
 * is mutated iff fully inside one.
 */
export function computeRangeParts(weighted, loc, totalWeight) {
  const partCount = Math.min(
    MAX_RANGE_PARTS,
    Math.ceil(totalWeight / RANGE_TARGET_WEIGHT),
  );
  if (partCount < 2) return null;

  const { placed, unplacedWeight } = placedSpans(weighted, loc);
  const keys = candidateKeys(placed, loc);
  const startKey = FILE_START_KEY;
  const eofKey = eofKeyOf(loc);
  const safeKeys = safeCutKeys(keys, placed).filter(
    (key) => key > startKey && key < eofKey,
  );
  if (safeKeys.length === 0) return null;

  const { byStart, cumulative } = cumulativeStarts(placed, unplacedWeight);
  const cuts = chooseCuts({
    safeKeys,
    byStart,
    cumulative,
    totalWeight,
    partCount,
    loc,
  });
  if (cuts.length === 0) return null;
  return assignPartWeights(cuts, placed, unplacedWeight, loc);
}
