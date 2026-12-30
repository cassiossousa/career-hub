#!/usr/bin/env node
/**
 * Generates mutation-shard-weights.json - per-file cost weights
 * that mutation-targets.mjs uses to balance `--shard i/n` assignments by
 * estimated time instead of file count.
 *
 * Weight model: a mutant's measured `duration` (ms) when the report
 * carries one - Timeout mutants cost ~60-170s each and dominate shard
 * time, which the old proxy could not see. Mutants without a duration
 * (Ignored/NoCoverage never ran, RuntimeError) fall back to the proxy:
 *
 *   proxy = 1 runner slot + one Jest run per covering spec test
 *
 * `coveredBy` holds test ids; report.testFiles maps each spec file to its
 * tests, so the join yields the distinct spec files a mutant triggers,
 * weighted by each spec's test count - a closer proxy for spec runtime
 * than counting files equally. Static mutants are excluded - the gates
 * pass --ignoreStatic. Test ids are only unique within one report, so
 * each report is reduced independently and file weights merge
 * first-wins. Mixed units are fine: weights are only compared, and
 * duration-less mutants are rare and cheap.
 *
 * Sources, in precedence order (first report wins per file):
 *   <workspace>/reports/mutation/mutation.json      (full core run)
 *   <workspace>/reports/stryker-incremental.json    (accumulated diff/core runs)
 * `--report <path>` (repeatable) restricts to explicit reports; shard
 * CI artifacts can be merged by passing each shard's mutation.json.
 * `--out <path>` overrides the committed weights file (used by specs).
 *
 * Files absent from every report get no entry; mutation-targets.mjs
 * estimates them at runtime as LOC x meta density. Files whose weight
 * clears RANGE_SPLIT_MIN_WEIGHT additionally get a `ranges` entry -
 * sub-file parts for Stryker's `--mutate file:start-end` syntax, with
 * boundaries chosen so no mutant span crosses them (Stryker only mutates
 * mutants fully inside a range) plus a source hash - shard time falls
 * back to the whole file when the source drifted. Regenerate with:
 *
 *   node scripts/mutation-shard-weights.mjs <workspaceDir> --write
 *
 * The committed JSON carries no timestamps - dev-standards determinism.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger } from './logger.mjs';
import {
  computeRangeParts,
  RANGE_SPLIT_MIN_WEIGHT,
  sourceHash,
} from './mutation-ranges.mjs';
import { coreFileMatcher, MUTATION_WORKSPACES } from './mutation-targets.mjs';
import { argValue, invokedAsScript } from './script-cli.mjs';

const log = createLogger('mutation-shard-weights');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEIGHTS_PATH = path.join(ROOT, 'mutation-shard-weights.json');

const SOURCE_EXTENSIONS = /\.(ts|tsx)$/;

function isWeightableFile(rel) {
  return (
    SOURCE_EXTENSIONS.test(rel) &&
    !rel.endsWith('.d.ts') &&
    !/\.(spec|test)\.(ts|tsx)$/.test(rel)
  );
}

function sourceLines(source) {
  return typeof source === 'string' ? source.split(/\r?\n/).length : 0;
}

/** Maps every test id in report.testFiles to its spec file path. */
function buildTestIdIndex(report) {
  const index = new Map();
  const pairs = Object.entries(report?.testFiles ?? {}).flatMap(
    ([specFile, entry]) =>
      (entry?.tests ?? []).map((test) => [test?.id, specFile]),
  );
  for (const [id, specFile] of pairs) {
    if (id !== undefined) index.set(String(id), specFile);
  }
  return index;
}

/** Spec file -> its test count; the runtime proxy for one spec run. */
function buildSpecTestCounts(report) {
  const counts = new Map();
  for (const [specFile, entry] of Object.entries(report?.testFiles ?? {})) {
    counts.set(specFile, (entry?.tests ?? []).length);
  }
  return counts;
}

function coveringSpecFiles(mutant, testIdIndex) {
  const files = new Set();
  for (const id of mutant?.coveredBy ?? []) {
    const specFile = testIdIndex.get(String(id));
    if (specFile !== undefined) files.add(specFile);
  }
  return files;
}

function coveringSpecTestCost(mutant, testIdIndex, specTestCounts) {
  let cost = 0;
  for (const specFile of coveringSpecFiles(mutant, testIdIndex)) {
    cost += specTestCounts.get(specFile) ?? 1;
  }
  return cost;
}

// Measured duration (ms) is the truest shard-cost signal; the proxy only
// covers mutants that never ran (Ignored/NoCoverage/RuntimeError).
function mutantWeight(mutant, testIdIndex, specTestCounts) {
  if (Number.isFinite(mutant?.duration) && mutant.duration > 0) {
    return mutant.duration;
  }
  return 1 + coveringSpecTestCost(mutant, testIdIndex, specTestCounts);
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function roundDensity(value) {
  return Number(value.toFixed(6));
}

function countedMutants(entry) {
  return (entry?.mutants ?? []).filter((m) => m?.static !== true);
}

// Per-mutant weight: measured duration (ms) when present, else the proxy
// in "covering spec test runs" units - one runner slot plus one Jest run
// per covering spec test. `cover` keeps the proxy cost for density meta.
function weightedMutants(mutants, testIdIndex, specTestCounts) {
  return mutants.map((mutant) => ({
    mutant,
    weight: mutantWeight(mutant, testIdIndex, specTestCounts),
    cover: coveringSpecTestCost(mutant, testIdIndex, specTestCounts),
  }));
}

// Emit space: 1-indexed lines, 0-indexed columns. The last part's endCol
// stays null so Stryker reads it as end-of-line (its default
// MAX_SAFE_INTEGER), covering whatever the file grows to.
function emitPart(part, index, count, loc) {
  const isLast = index === count - 1;
  return {
    startLine: part.start.line + 1,
    startCol: part.start.col,
    endLine: isLast ? loc : part.end.line + 1,
    endCol: isLast ? null : part.end.col,
    weight: part.weight,
  };
}

function collectRanges({ acc, rel, entry, weighted, weight, loc }) {
  if (weight <= RANGE_SPLIT_MIN_WEIGHT) return;
  const parts = computeRangeParts(weighted, loc, weight);
  if (parts === null) return;
  const hash = sourceHash(entry?.source);
  acc.ranges[rel] = {
    lines: loc,
    ...(hash === null ? {} : { hash }),
    parts: parts.map((part, i) => emitPart(part, i, parts.length, loc)),
  };
}

function collectFileWeight(rel, entry, acc) {
  if (!isWeightableFile(rel) || rel in acc.files) return;
  const mutants = countedMutants(entry);
  if (mutants.length === 0) return;

  const weighted = weightedMutants(
    mutants,
    acc.testIdIndex,
    acc.specTestCounts,
  );
  const weight = weighted.reduce((sum, m) => sum + m.weight, 0);
  const coverTotal = weighted.reduce((sum, m) => sum + m.cover, 0);
  acc.files[rel] = weight;

  const loc = sourceLines(entry?.source);
  if (loc <= 0) return;
  acc.density.mutantsPerLine.push(mutants.length / loc);
  acc.density.coverPerMutant.push(coverTotal / mutants.length);
  if (weight > 0) acc.density.weightPerLine.push(weight / loc);
  collectRanges({ acc, rel, entry, weighted, weight, loc });
}

function collectReportFiles(report, files, density, ranges) {
  const acc = {
    files,
    density,
    ranges,
    testIdIndex: buildTestIdIndex(report),
    specTestCounts: buildSpecTestCounts(report),
  };
  for (const [rel, entry] of Object.entries(report.files ?? {})) {
    collectFileWeight(rel, entry, acc);
  }
}

/**
 * Reduces Stryker JSON reports to { files, meta }. `files` maps
 * workspace-relative source paths to integer weights; `meta` carries the
 * density ratios mutation-targets.mjs needs to estimate unreported files.
 * Accepts one report or an array; earlier reports win per file.
 */
export function extractWeights(reports) {
  const list = Array.isArray(reports) ? reports : [reports];
  const files = {};
  const ranges = {};
  const density = {
    mutantsPerLine: [],
    coverPerMutant: [],
    weightPerLine: [],
  };
  for (const report of list) {
    if (report != null) collectReportFiles(report, files, density, ranges);
  }
  return {
    files: Object.fromEntries(
      Object.entries(files).toSorted(([a], [b]) => (a < b ? -1 : 1)),
    ),
    ranges: Object.fromEntries(
      Object.entries(ranges).toSorted(([a], [b]) => (a < b ? -1 : 1)),
    ),
    meta: {
      mutantsPerLine: roundDensity(median(density.mutantsPerLine)),
      coverTestsPerMutant: roundDensity(median(density.coverPerMutant)),
      weightPerLine: roundDensity(median(density.weightPerLine)),
    },
  };
}

function defaultReportPaths(workspaceDir) {
  return [
    path.join(ROOT, workspaceDir, 'reports/mutation/mutation.json'),
    path.join(ROOT, workspaceDir, 'reports/stryker-incremental.json'),
  ];
}

function loadReport(reportPath) {
  if (!existsSync(reportPath)) return null;
  try {
    return JSON.parse(readFileSync(reportPath, 'utf8'));
  } catch (error) {
    log.error(`Cannot parse report ${reportPath}: ${error}`);
    process.exit(1);
  }
}

function readWeightsFile(outPath) {
  if (!existsSync(outPath)) return {};
  try {
    return JSON.parse(readFileSync(outPath, 'utf8'));
  } catch (error) {
    log.error(`Cannot parse ${outPath}: ${error}`);
    process.exit(1);
  }
}

function writeWeightsFile(data, outPath) {
  const sorted = Object.fromEntries(
    Object.entries(data).toSorted(([a], [b]) => (a < b ? -1 : 1)),
  );
  writeFileSync(outPath, `${JSON.stringify(sorted, null, 2)}\n`);
}

// Collects every --report/--report=<path> occurrence; argValue only sees
// the first, and shard artifacts need all of them merged.
function reportArgs(argv) {
  const values = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--report') values.push(argv[i + 1]);
    else if (arg.startsWith('--report=')) {
      values.push(arg.slice('--report='.length));
    }
  }
  return values.filter((v) => typeof v === 'string' && v.length > 0);
}

function resolveReports(argv, workspaceDir) {
  const explicitReports = reportArgs(argv);
  const reportPaths = explicitReports.length
    ? explicitReports.map((p) => path.resolve(p))
    : defaultReportPaths(workspaceDir);
  const foundPaths = reportPaths.filter((p) => existsSync(p));
  if (foundPaths.length === 0) {
    log.error(
      `No Stryker report found for ${workspaceDir}. Run an unsharded ` +
        'check-mutation-core (or any mutation run - the incremental ' +
        'report accumulates) first, or pass --report <path>.',
    );
    return null;
  }
  return { reports: foundPaths.map(loadReport), foundPaths };
}

// Only the workspace's declared mutation surface is shardable - diff
// runs leave reports full of out-of-scope files (features/, ui/) whose
// weights would never be looked up and would skew the density meta.
function scopeReportsToCore(reports, workspace) {
  const inCoreScope = coreFileMatcher(workspace);
  return reports.map((report) => ({
    ...report,
    files: Object.fromEntries(
      Object.entries(report.files ?? {}).filter(([rel]) => inCoreScope(rel)),
    ),
  }));
}

function printSummary(workspaceDir, extracted, foundPaths) {
  const entries = Object.entries(extracted.files);
  const totalWeight = entries.reduce((sum, [, w]) => sum + w, 0);
  log.info(
    `${workspaceDir}: ${entries.length} weighted files, ` +
      `total weight ${totalWeight}, meta ${JSON.stringify(extracted.meta)} ` +
      `(sources: ${foundPaths.join(', ')})`,
  );
  const top = entries.toSorted((a, b) => b[1] - a[1]).slice(0, 10);
  for (const [rel, weight] of top) {
    log.info(`  ${weight}\t${rel}`);
  }
}

function persistEntry(workspaceDir, extracted, outPath) {
  const hasData =
    Object.keys(extracted.files).length > 0 ||
    Object.keys(extracted.ranges).length > 0 ||
    extracted.meta.mutantsPerLine > 0;
  if (!hasData) {
    log.warn(
      `${workspaceDir}: reports contain no in-scope mutants - nothing to write.`,
    );
    return 0;
  }
  const data = readWeightsFile(outPath);
  data[workspaceDir] = extracted;
  writeWeightsFile(data, outPath);
  log.info(`Wrote ${outPath}`);
  return 0;
}

const USAGE =
  'Usage: node scripts/mutation-shard-weights.mjs <workspaceDir> ' +
  '[--report <path>]... [--write] [--out <path>]\n';

function resolveWorkspace(argv) {
  const workspaceDir = argv[2];
  const workspace = MUTATION_WORKSPACES[workspaceDir];
  if (!workspaceDir || workspaceDir.startsWith('--') || !workspace) {
    log.error(
      `${USAGE}Known workspaces: ${Object.keys(MUTATION_WORKSPACES).join(', ')}`,
    );
    process.exit(1);
  }
  return { workspaceDir, workspace };
}

export function run(argv = process.argv) {
  const { workspaceDir, workspace } = resolveWorkspace(argv);
  const resolved = resolveReports(argv, workspaceDir);
  if (resolved === null) return 1;

  const extracted = extractWeights(
    scopeReportsToCore(resolved.reports, workspace),
  );
  printSummary(workspaceDir, extracted, resolved.foundPaths);

  if (!argv.includes('--write')) {
    log.info(
      `Pass --write to merge into ${argValue('--out') ?? 'mutation-shard-weights.json'}.`,
    );
    return 0;
  }
  const outArg = argValue('--out');
  const outPath = outArg ? path.resolve(outArg) : WEIGHTS_PATH;
  return persistEntry(workspaceDir, extracted, outPath);
}

if (invokedAsScript(import.meta.url)) {
  process.exitCode = run();
}
