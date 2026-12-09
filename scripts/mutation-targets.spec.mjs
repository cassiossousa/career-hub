// Tests for scripts/mutation-targets.mjs - run with
// `node --test scripts/mutation-targets.spec.mjs`.
// Covers the --shard machinery: parseShard validation, round-robin
// distribution, and coreGlobs expansion honoring negations.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  expandCoreFiles,
  parseShard,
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

test('parseShard accepts i/n and returns null for 1/1', () => {
  assert.deepEqual(parseShard('2/4'), { index: 2, total: 4 });
  assert.equal(parseShard('1/1'), null);
});

test('shardFiles round-robins deterministically and covers all files', () => {
  const files = Array.from({ length: 10 }, (_, i) => `f${i}.ts`);
  const shards = [1, 2, 3, 4].map((i) =>
    shardFiles(files, { index: i, total: 4 }),
  );
  assert.deepEqual(
    shards.map((s) => s.length),
    [3, 3, 2, 2],
  );
  assert.deepEqual(shards.flat().toSorted(), [...files].toSorted());
  // Every file lands in exactly one shard, in sorted order.
  assert.deepEqual(shards[0], ['f0.ts', 'f4.ts', 'f8.ts']);
});

test('expandCoreFiles returns sorted ts files with no spec/test/d.ts leaks', () => {
  const files = expandCoreFiles('apps/job-tracker', JOB_TRACKER);
  assert.ok(
    files.length > 50,
    `expected a real core surface, got ${files.length}`,
  );
  assert.ok(files.every((f) => f.endsWith('.ts') || f.endsWith('.tsx')));
  assert.ok(files.every((f) => !/\.(spec|test)\.(ts|tsx)$/.test(f)));
  assert.ok(files.every((f) => !f.endsWith('.d.ts')));
  assert.deepEqual(files, [...files].toSorted());
});

test('sharded core expansion partitions the full file set', () => {
  const files = expandCoreFiles('apps/job-tracker', JOB_TRACKER);
  const union = [1, 2, 3, 4].flatMap((i) =>
    shardFiles(files, { index: i, total: 4 }),
  );
  assert.deepEqual([...union].toSorted(), files);
});
