// Tests for scripts/mutation-targets.mjs - run with
// `node --test scripts/mutation-targets.spec.mjs`.
// Covers the --shard machinery: parseShard validation, weight-balanced
// LPT partitioning, cost estimation tiers, and coreGlobs expansion
// honoring negations.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  estimateFileWeight,
  expandCoreFiles,
  parseShard,
  partitionFiles,
  shardFiles,
} from './mutation-targets.mjs';

const CORE_GLOBS = [
  'src/services/**',
  'src/types/**',
  'src/store/**',
  'src/i18n/dictionaries.ts',
  'src/i18n/interpolate.ts',
  'src/app/storage.ts',
  'src/app/routePaths.ts',
  '!src/**/*.spec.ts',
  '!src/**/*.spec.tsx',
  '!src/**/*.test.ts',
  '!src/**/*.test.tsx',
].join(',');

const JOB_TRACKER = { coreGlobs: CORE_GLOBS };
const JOB_TRACKER_DIR = 'apps/job-tracker';

test('parseShard accepts i/n and returns null for 1/1', () => {
  assert.deepEqual(parseShard('2/4'), { index: 2, total: 4 });
  assert.equal(parseShard('1/1'), null);
});

test('partitionFiles covers every file exactly once, deterministically', () => {
  const files = Array.from({ length: 10 }, (_, i) => `f${i}.ts`);
  const weightOf = (f) => files.indexOf(f) + 1;
  const bins = partitionFiles(files, 4, weightOf);
  assert.equal(bins.length, 4);
  assert.deepEqual(
    bins.flatMap((b) => b.files).toSorted(),
    [...files].toSorted(),
  );
  // Deterministic: same input, same partition.
  assert.deepEqual(
    partitionFiles(files, 4, weightOf).map((b) => b.files),
    bins.map((b) => b.files),
  );
  // LPT sanity: heaviest file (f9, weight 10) opens shard 1 alone-ish and
  // total loads stay within one max-weight of each other.
  const loads = bins.map((b) => b.load);
  assert.ok(Math.max(...loads) - Math.min(...loads) <= 10);
});

test('partitionFiles isolates a dominant file instead of round-robining it', () => {
  const files = ['heavy.ts', 'a.ts', 'b.ts', 'c.ts', 'd.ts'];
  const weights = {
    'heavy.ts': 100,
    'a.ts': 1,
    'b.ts': 1,
    'c.ts': 1,
    'd.ts': 1,
  };
  const bins = partitionFiles(files, 2, (f) => weights[f]);
  assert.deepEqual(bins[0].files, ['heavy.ts']);
  assert.deepEqual(bins[1].files, ['a.ts', 'b.ts', 'c.ts', 'd.ts']);
});

test('estimateFileWeight prefers the committed weight over estimates', () => {
  const entry = {
    files: { 'src/a.ts': 42 },
    meta: { mutantsPerLine: 0.5, coverTestsPerMutant: 2 },
  };
  assert.equal(estimateFileWeight('src/a.ts', entry, 100), 42);
});

test('estimateFileWeight falls back to LOC x density for unreported files', () => {
  const entry = {
    files: {},
    meta: { mutantsPerLine: 0.5, coverTestsPerMutant: 2 },
  };
  // 100 LOC * 0.5 mutants/line * (1 + 2 covering spec tests) = 150
  assert.equal(estimateFileWeight('src/new.ts', entry, 100), 150);
});

test('estimateFileWeight degrades to LOC, then 1, with no weights at all', () => {
  const UNWEIGHTED = 'src/unweighted.ts';
  assert.equal(estimateFileWeight(UNWEIGHTED, undefined, 30), 30);
  assert.equal(estimateFileWeight(UNWEIGHTED, undefined, 0), 1);
  assert.equal(estimateFileWeight(UNWEIGHTED, { files: {} }, 0), 1);
});

test('shardFiles partitions the real core surface without loss', () => {
  const files = expandCoreFiles(JOB_TRACKER_DIR, JOB_TRACKER);
  const union = [1, 2, 3, 4].flatMap((i) =>
    shardFiles(files, { index: i, total: 4 }, JOB_TRACKER_DIR),
  );
  assert.deepEqual([...union].toSorted(), files);
});

test('expandCoreFiles returns sorted ts files with no spec/test/d.ts leaks', () => {
  const files = expandCoreFiles(JOB_TRACKER_DIR, JOB_TRACKER);
  assert.ok(
    files.length > 50,
    `expected a real core surface, got ${files.length}`,
  );
  assert.ok(files.every((f) => f.endsWith('.ts') || f.endsWith('.tsx')));
  assert.ok(files.every((f) => !/\.(spec|test)\.(ts|tsx)$/.test(f)));
  assert.ok(files.every((f) => !f.endsWith('.d.ts')));
  assert.deepEqual(files, [...files].toSorted());
});
