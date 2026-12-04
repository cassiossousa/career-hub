#!/usr/bin/env node
// Diff-coverage (patch coverage) gate - the line-level companion to
// check-new-code-tests.mjs. Every executable line this change adds or
// modifies in a coverable target must be executed by the test suite:
//
//   - apps/*/src + packages/* -> jest coverage-final.json artifacts
//   - scripts/* -> V8 coverage from run-scripts-coverage.mjs
//     (NODE_V8_COVERAGE; spec-spawned gate scripts are captured too)
//
// Changed lines = `git diff -U0 <merge-base>` against the working tree
// (committed + uncommitted in one pass) plus untracked files. Targets
// reuse isTargetFile, so type-only modules, barrels, specs, and exempt
// surfaces never reach this gate. A changed target with no coverage
// artifact entry is a violation. Missing artifacts -> skip + exit 0.
//
//   node scripts/check-diff-coverage.mjs [--min-patch-coverage 100]
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { git, resolveBase } from './check-new-code-tests.mjs';
import {
  allowlistEntryAppliesTo,
  allowlistMatches,
  parseAllowlist,
} from './checkNewCodeAllowlist.mjs';
import { isTargetFile } from './checkNewCodeTargets.mjs';
import {
  istanbulCoverage,
  v8CoverageIndex,
  v8FileHits,
} from './diffCoverageData.mjs';
import { resolveRootArg } from './repo-root.mjs';
import { argValue, invokedAsScript } from './script-cli.mjs';

// New-side line range of a `@@ -a,b +c,d @@` hunk header, or null.
function plusRangePart(header) {
  return header.split('+')[1]?.split(' ')[0] ?? null;
}

function validHunkRange(start, count) {
  return Number.isFinite(start) && Number.isFinite(count) && count > 0;
}

function hunkNewRange(header) {
  const plus = plusRangePart(header);
  if (plus === null) return null;
  const [startRaw, countRaw] = plus.split(',');
  const start = Number(startRaw);
  const count = Number(countRaw || '1');
  return validHunkRange(start, count) ? { start, count } : null;
}

function addHunkLines(changed, current, header) {
  const range = hunkNewRange(header);
  if (range === null) return;
  const lines = changed.get(current) ?? new Set();
  for (let n = range.start; n < range.start + range.count; n += 1) {
    lines.add(n);
  }
  changed.set(current, lines);
}

function trackFileHeader(line) {
  if (!line.startsWith('+++ ')) return null;
  const target = line.slice(4).trim();
  return target === '/dev/null' ? null : target.replace(/^b\//, '');
}

// `git diff -U0` output -> Map<repoRel, Set<new-side line numbers>>.
export function parseDiffLines(diffText) {
  const changed = new Map();
  let current = null;
  for (const line of diffText.split('\n')) {
    const headerTarget = trackFileHeader(line);
    if (headerTarget !== null || line.startsWith('+++ ')) {
      current = headerTarget;
      continue;
    }
    if (line.startsWith('@@') && current !== null) {
      addHunkLines(changed, current, line);
    }
  }
  return changed;
}

function untrackedChangedLines(root) {
  const out = git(['ls-files', '--others', '--exclude-standard'], root);
  const changed = new Map();
  for (const rel of out
    .split('\n')
    .map((l) => l.trim().replaceAll('\\', '/'))) {
    if (!rel || !/\.(?:ts|tsx|mjs|cjs|js)$/.test(rel)) continue;
    const abs = path.join(root, rel);
    if (!existsSync(abs)) continue;
    const text = readFileSync(abs, 'utf8');
    const count = text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
    changed.set(rel, new Set(Array.from({ length: count }, (_, i) => i + 1)));
  }
  return changed;
}

export function changedLineMap(root, base) {
  const changed = parseDiffLines(git(['diff', '-U0', base], root));
  for (const [rel, lines] of untrackedChangedLines(root)) {
    changed.set(rel, lines);
  }
  return changed;
}

function hitsFor(rel, root, istanbul, v8Index) {
  const istanbulHits = istanbul.get(rel);
  if (istanbulHits) return istanbulHits;
  if (!rel.startsWith('scripts/')) return null;
  const abs = path.join(root, rel);
  const ranges = v8Index.get(abs);
  if (!ranges || !existsSync(abs)) return null;
  return v8FileHits(abs, ranges);
}

function targetLineStats(lines, hits) {
  const execLines = [...lines].filter((n) => hits.exec.has(n));
  const misses = execLines.filter((n) => !hits.covered.has(n));
  return { execCount: execLines.length, missCount: misses.length, misses };
}

export function evaluate(ctx) {
  const { changed, root, istanbul, v8Index } = ctx;
  let covered = 0;
  let total = 0;
  const uncovered = new Map();
  const noData = [];
  const sorted = [...changed.entries()].toSorted(([a], [b]) =>
    a.localeCompare(b),
  );
  for (const [rel, lines] of sorted) {
    if (!isTargetFile(rel, root)) continue;
    const hits = hitsFor(rel, root, istanbul, v8Index);
    if (hits === null) {
      noData.push(rel);
      continue;
    }
    const stats = targetLineStats(lines, hits);
    covered += stats.execCount - stats.missCount;
    total += stats.execCount;
    if (stats.missCount > 0) uncovered.set(rel, stats.misses);
  }
  return { covered, total, uncovered, noData };
}

function formatUncovered(uncovered, noData) {
  const lines = [];
  for (const [rel, misses] of uncovered) {
    const shown = misses.slice(0, 20).join(', ');
    const more = misses.length > 20 ? ` (+${misses.length - 20} more)` : '';
    lines.push(`  uncovered ${rel}:${shown}${more}`);
  }
  for (const rel of noData) {
    lines.push(`  no coverage data ${rel} - changed code nothing executes`);
  }
  return lines;
}

function patchPct(covered, total) {
  return total === 0 ? 100 : (100 * covered) / total;
}

function report(result, minPct) {
  const { covered, total, uncovered, noData } = result;
  if (total === 0 && noData.length === 0) {
    console.log('Diff coverage: no executable changed lines in targets.');
    return 0;
  }
  const pct = patchPct(covered, total);
  console.log(
    `Diff coverage: ${covered}/${total} changed executable lines covered ` +
      `(${pct.toFixed(1)}%, floor ${minPct}%)`,
  );
  for (const line of formatUncovered(uncovered, noData)) {
    console.log(line);
  }
  if (pct < minPct || noData.length > 0) {
    console.log(
      `FAIL: patch coverage ${pct.toFixed(1)}% below floor ${minPct}% ` +
        'or changed targets lack coverage data. Cover the changed lines.',
    );
    return 1;
  }
  return 0;
}

// `.regression-gate-allowlist.json` excuses changed targets that no coverage
// artifact can ever contain (SPA entry points, Jest harness files). It only
// filters the noData list - uncovered executable lines still fail.
export function allowlistedNoData(noData, entries) {
  return noData.filter((rel) =>
    entries.some(
      (entry) =>
        allowlistEntryAppliesTo(entry, 'diff-coverage') &&
        allowlistMatches(rel, entry.path),
    ),
  );
}

function collectArtifacts(root) {
  return {
    istanbul: istanbulCoverage(root),
    v8Index: v8CoverageIndex(path.join(root, 'coverage', 'v8-scripts')),
  };
}

function hasAnyArtifact({ istanbul, v8Index }) {
  return istanbul.size > 0 || v8Index.size > 0;
}

export function run(root, { baseRef = null, minPct = 100 } = {}) {
  const base = resolveBase(root, baseRef);
  if (!base) {
    console.log('check-diff-coverage: no base ref - skipping.');
    return 0;
  }
  const artifacts = collectArtifacts(root);
  if (!hasAnyArtifact(artifacts)) {
    console.log(
      'check-diff-coverage: no coverage artifacts - run the coverage ' +
        'suites first. Skipping.',
    );
    return 0;
  }
  const changed = changedLineMap(root, base);
  const { entries, errors } = parseAllowlist(root);
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    return 1;
  }
  const result = evaluate({ changed, root, ...artifacts });
  const allowed = new Set(allowlistedNoData(result.noData, entries));
  for (const rel of allowed) {
    console.log(`  allowlisted no-data ${rel}`);
  }
  return report(
    { ...result, noData: result.noData.filter((rel) => !allowed.has(rel)) },
    minPct,
  );
}

if (invokedAsScript(import.meta.url)) {
  const minArg = argValue('--min-patch-coverage');
  process.exitCode = run(resolveRootArg(), {
    baseRef: argValue('--base'),
    minPct: minArg === null ? 100 : Number(minArg),
  });
}
