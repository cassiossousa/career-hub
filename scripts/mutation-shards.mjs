/**
 * Shard-weight resolution and mutation-unit expansion shared by the
 * mutation gates. Files whose committed weights carry `ranges` (see
 * mutation-shard-weights.mjs and mutation-ranges.mjs) expand into
 * `rel:startLine:startCol-endLine` range targets - but only while a
 * source hash proves the file is unchanged since the report was cut, so
 * drifted boundaries can never silently drop mutants.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { sourceHash } from './mutation-ranges.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEIGHTS_PATH = fileURLToPath(
  new URL('../mutation-shard-weights.json', import.meta.url),
);

let weightsCache;

const META_KEYS = ['mutantsPerLine', 'coverTestsPerMutant', 'weightPerLine'];

function sanitizeMeta(meta) {
  for (const key of META_KEYS) {
    if (!Number.isFinite(meta[key])) meta[key] = 0;
  }
}

function sanitizeEntry(entry) {
  if (entry?.meta) sanitizeMeta(entry.meta);
  if (entry?.ranges !== undefined && typeof entry.ranges !== 'object') {
    delete entry.ranges;
  }
}

/** Coerces hand-edited meta ratios to finite numbers; files weights are validated per lookup. */
function sanitizeWeights(data) {
  for (const entry of Object.values(data ?? {})) sanitizeEntry(entry);
  return data;
}

/**
 * Loads mutation-shard-weights.json once per process. A missing or
 * corrupt file yields null - sharding falls back to LOC weights, which
 * still beats file-count round-robin.
 */
function loadShardWeights() {
  if (weightsCache !== undefined) return weightsCache;
  try {
    weightsCache = sanitizeWeights(
      JSON.parse(readFileSync(WEIGHTS_PATH, 'utf8')),
    );
  } catch {
    weightsCache = null;
  }
  return weightsCache;
}

function countLines(text) {
  return text.split(/\r?\n/).length;
}

/**
 * Three-tier file cost estimate, in measured-duration units (ms) with a
 * legacy proxy fallback for weights files generated before duration
 * weighting:
 * 1. committed report weight (mutation-shard-weights.json)
 * 2. LOC x workspace density ratios for files added since the last
 *    weights regeneration
 * 3. raw LOC when no weights exist at all
 */
function densityEstimate(meta, loc) {
  if (!meta || loc <= 0) return null;
  // weightPerLine (measured ms/line) is the current model; the
  // mutants/cover proxy remains for weights files generated before it.
  if (Number.isFinite(meta.weightPerLine) && meta.weightPerLine > 0) {
    return Math.max(1, Math.ceil(loc * meta.weightPerLine));
  }
  if (meta.mutantsPerLine <= 0) return null;
  return Math.max(
    1,
    Math.ceil(loc * meta.mutantsPerLine * (1 + meta.coverTestsPerMutant)),
  );
}

export function estimateFileWeight(rel, weightsEntry, loc) {
  const known = weightsEntry?.files?.[rel];
  if (Number.isFinite(known)) return Math.max(1, known);
  return densityEstimate(weightsEntry?.meta, loc) ?? Math.max(1, loc);
}

/**
 * Type-only modules (export type/interface, import type) transpile to an
 * empty `export {};` - Stryker instruments 0 mutants, so their true shard
 * cost is ~zero regardless of line count, and a diff targeting only such
 * files exits "No tests were executed". Generated contracts like
 * services/api/generated/openapi.ts are 9k lines of pure types; weighting
 * them by LOC would pin a whole shard to a file that finishes instantly.
 */
export function emitsRuntimeCode(workspaceRoot, rel) {
  let source;
  try {
    source = readFileSync(path.join(workspaceRoot, rel), 'utf8');
  } catch {
    return true;
  }
  const { outputText } = ts.transpileModule(source, {
    fileName: rel,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
      // Without this a leading comment survives transpile and a pure-type
      // module looks like it emits runtime code.
      removeComments: true,
    },
  });
  return outputText.replaceAll('export {};', '').trim() !== '';
}

const locResolverCache = new Map();

/**
 * LOC resolver for one workspace: 0 for files that emit no runtime code
 * (type-only modules instrument 0 mutants) or vanished files, else the
 * line count. Cached per workspace - shard partitioning reads every file.
 */
function fileLoc(workspaceRoot, rel) {
  if (!emitsRuntimeCode(workspaceRoot, rel)) return 0;
  try {
    return countLines(readFileSync(path.join(workspaceRoot, rel), 'utf8'));
  } catch (error) {
    // Vanished between glob and weight -> minimal weight; other failures surface.
    if (error?.code !== 'ENOENT') throw error;
    return 0;
  }
}

function createLocResolver(workspaceRoot) {
  const locCache = new Map();
  return (rel) => {
    if (!locCache.has(rel)) {
      locCache.set(rel, fileLoc(workspaceRoot, rel));
    }
    return locCache.get(rel);
  };
}

function locResolver(workspaceDir) {
  if (!locResolverCache.has(workspaceDir)) {
    locResolverCache.set(
      workspaceDir,
      createLocResolver(path.join(ROOT, workspaceDir)),
    );
  }
  return locResolverCache.get(workspaceDir);
}

const hashResolverCache = new Map();

/** Source-hash resolver; null means "cannot verify" -> whole-file fallback. */
function hashResolver(workspaceDir) {
  if (!hashResolverCache.has(workspaceDir)) {
    const workspaceRoot = path.join(ROOT, workspaceDir);
    const cache = new Map();
    hashResolverCache.set(workspaceDir, (rel) => {
      if (!cache.has(rel)) {
        cache.set(rel, fileHash(workspaceRoot, rel));
      }
      return cache.get(rel);
    });
  }
  return hashResolverCache.get(workspaceDir);
}

function fileHash(workspaceRoot, rel) {
  try {
    return sourceHash(readFileSync(path.join(workspaceRoot, rel), 'utf8'));
  } catch {
    return null;
  }
}

/** Cached weight resolver for one workspace's file list. */
function buildWeightResolver(workspaceDir) {
  const entry = loadShardWeights()?.[workspaceDir];
  const locOf = locResolver(workspaceDir);
  return (rel) => estimateFileWeight(rel, entry, locOf(rel));
}

const resolverCache = new Map();

/** Cached file-level weight resolver for one workspace's diff-gate sharding. */
export function fileWeightResolver(workspaceDir) {
  if (!resolverCache.has(workspaceDir)) {
    resolverCache.set(workspaceDir, buildWeightResolver(workspaceDir));
  }
  return resolverCache.get(workspaceDir);
}

/**
 * LPT (longest-processing-time) greedy bin-packing: heaviest files claim
 * the lightest shard first, ties broken by path then shard index so the
 * partition is deterministic. Returns bins as { files, load } sorted by
 * shard index; every input file lands in exactly one bin.
 */
export function partitionFiles(files, total, weightOf) {
  const bins = Array.from({ length: total }, () => ({ load: 0, files: [] }));
  const ordered = files
    .map((file) => ({ file, weight: weightOf(file) }))
    .toSorted((a, b) => b.weight - a.weight || (a.file < b.file ? -1 : 1));
  for (const { file, weight } of ordered) {
    let lightest = bins[0];
    for (const bin of bins) {
      if (bin.load < lightest.load) lightest = bin;
    }
    lightest.files.push(file);
    lightest.load += weight;
  }
  for (const bin of bins) bin.files = bin.files.toSorted();
  return bins;
}

function startPositionValid(part) {
  return (
    Number.isInteger(part.startLine) &&
    part.startLine >= 1 &&
    Number.isInteger(part.startCol) &&
    part.startCol >= 0
  );
}

function endColValid(endCol, isLast) {
  return isLast ? endCol === null : Number.isInteger(endCol) && endCol >= 0;
}

function sameLineOrderValid(part) {
  return (
    part.endLine !== part.startLine ||
    part.endCol === null ||
    part.endCol >= part.startCol
  );
}

function weightValid(weight) {
  return Number.isFinite(weight) && weight > 0;
}

function partBoundsValid(part, isLast) {
  const boundsOk =
    startPositionValid(part) &&
    Number.isInteger(part.endLine) &&
    part.endLine >= part.startLine &&
    endColValid(part.endCol, isLast);
  const tailOk = sameLineOrderValid(part) && weightValid(part.weight);
  return boundsOk && tailOk;
}

function cleanPartsList(parts) {
  const clean = [];
  for (const [i, part] of parts.entries()) {
    const fields = part ?? {};
    if (!partBoundsValid(fields, i === parts.length - 1)) return null;
    clean.push({
      startLine: fields.startLine,
      startCol: fields.startCol,
      endLine: fields.endLine,
      endCol: fields.endCol,
      weight: fields.weight,
    });
  }
  return clean;
}

// Tiling: each start equals the previous end; first starts at 1:0.
function sharesBoundary(part, prev) {
  return part.startLine === prev.endLine && part.startCol === prev.endCol;
}

function tilesCleanly(clean) {
  const [first] = clean;
  if (first.startLine !== 1 || first.startCol !== 0) return false;
  return clean.every(
    (part, i) => i === 0 || sharesBoundary(part, clean[i - 1]),
  );
}

function clampToLoc(clean, loc) {
  const surviving = clean.filter((part) => part.startLine <= loc);
  if (surviving.length === 0) return null;
  return surviving.map((part, i) =>
    i === surviving.length - 1 ? { ...part, endLine: loc, endCol: null } : part,
  );
}

/**
 * Validates a committed ranges entry against the file's current LOC and
 * returns safe parts, or null when the entry cannot be trusted (malformed
 * tiling, gaps, or non-finite weights would silently drop mutants - the
 * caller then falls back to the whole file). Parts are emitted-space
 * positions: 1-indexed lines, 0-indexed columns, and only the last part
 * may carry endCol: null (Stryker's end-of-line default). Parts are
 * clamped to the current file: entries past EOF drop out and the last
 * survivor extends to EOF so appended code stays covered.
 */
function validCleanParts(ranges) {
  if (!Array.isArray(ranges.parts) || ranges.parts.length === 0) return null;
  const clean = cleanPartsList(ranges.parts);
  return clean !== null && tilesCleanly(clean) ? clean : null;
}

function validRangeParts(ranges, loc) {
  if (loc <= 0 || ranges === null || typeof ranges !== 'object') return null;
  const clean = validCleanParts(ranges);
  return clean === null ? null : clampToLoc(clean, loc);
}

function rangesTrusted(ranges, rel, hashOf) {
  // `?.` keeps null/primitive entries safe - validRangeParts rejects them.
  return ranges?.hash === undefined || hashOf(rel) === ranges.hash;
}

function partTarget(rel, part) {
  const end =
    part.endCol === null ? `${part.endLine}` : `${part.endLine}:${part.endCol}`;
  return `${rel}:${part.startLine}:${part.startCol}-${end}`;
}

function fileUnits(rel, weightsEntry, locOf, hashOf) {
  const loc = locOf(rel);
  const ranges = weightsEntry?.ranges?.[rel];
  const parts =
    ranges !== undefined && rangesTrusted(ranges, rel, hashOf)
      ? validRangeParts(ranges, loc)
      : null;
  if (parts === null) {
    return [
      { target: rel, weight: estimateFileWeight(rel, weightsEntry, loc) },
    ];
  }
  return parts.map((part) => ({
    target: partTarget(rel, part),
    weight: part.weight,
  }));
}

/**
 * Expands core files into mutation units: whole files, or
 * `rel:startLine:startCol-endLine[:endCol]` range targets for files whose
 * committed weights carry `ranges` (heavy files split so LPT is not
 * pinned to one indivisible file). `locOf` is the workspace's cached line
 * counter - 0 means the file emits no runtime code and falls back to the
 * scalar weight path. `hashOf` verifies a ranges entry still matches the
 * file on disk; entries carrying a `hash` that no longer matches degrade
 * to the whole file so drifted boundaries can never silently drop
 * mutants.
 */
export function coreUnits(files, weightsEntry, locOf, hashOf = () => null) {
  return files.flatMap((rel) => fileUnits(rel, weightsEntry, locOf, hashOf));
}

export function unitsFor(workspaceDir, files) {
  return coreUnits(
    files,
    loadShardWeights()?.[workspaceDir],
    locResolver(workspaceDir),
    hashResolver(workspaceDir),
  );
}

export function partitionUnits(units, total) {
  const weightOf = new Map(units.map((unit) => [unit.target, unit.weight]));
  return partitionFiles(
    units.map((unit) => unit.target),
    total,
    (target) => weightOf.get(target),
  );
}

/**
 * Core-gate counterpart of shardFiles: partitions mutation UNITS (whole
 * files plus committed sub-file ranges) by estimated cost and returns the
 * shard's --mutate targets. Diff gating keeps file granularity - its
 * per-file floor gate cannot parse range targets.
 */
export function shardCoreTargets(files, shard, workspaceDir) {
  const units = unitsFor(workspaceDir, files);
  return partitionUnits(units, shard.total)[shard.index - 1].files;
}

/** Per-shard estimate table for the core gate's range-aware partition. */
export function logCoreShardSummary(logger, files, total, workspaceDir) {
  const units = unitsFor(workspaceDir, files);
  for (const [i, bin] of partitionUnits(units, total).entries()) {
    logger.info(
      `  shard ${i + 1}/${total}: ${bin.files.length} targets, est. weight ${bin.load}`,
    );
  }
}
