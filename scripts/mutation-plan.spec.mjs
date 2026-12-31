// Tests for scripts/mutation-plan.mjs - run with
// `node --test scripts/mutation-plan.spec.mjs`.
// Covers the CI matrix emission: every registry workspace appears, shard
// indices are contiguous i/n per workspace, report slugs match the
// artifact naming CI caches, and the plan is deterministic.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildMatrix, SHARD_COUNTS } from './mutation-plan.mjs';
import { MUTATION_WORKSPACES } from './mutation-targets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function pkgName(dir) {
  return JSON.parse(readFileSync(path.join(ROOT, dir, 'package.json'), 'utf8'))
    .name;
}

test('buildMatrix emits one entry per workspace shard with required fields', () => {
  const { include } = buildMatrix();
  assert.ok(include.length > 0);
  const dirs = new Set(Object.keys(MUTATION_WORKSPACES));
  for (const entry of include) {
    assert.ok(dirs.has(entry.dir), `unknown dir ${entry.dir}`);
    assert.equal(entry.workspace, pkgName(entry.dir));
    assert.match(entry.shard, /^\d+\/\d+$/);
    assert.equal(typeof entry.report, 'string');
    assert.ok(entry.report.length > 0);
  }
});

test('shard indices are contiguous 1..n within each workspace', () => {
  const { include } = buildMatrix();
  const byDir = new Map();
  for (const entry of include) {
    const list = byDir.get(entry.dir) ?? [];
    list.push(entry);
    byDir.set(entry.dir, list);
  }
  for (const [dir, entries] of byDir) {
    const totals = new Set(entries.map((e) => e.shard.split('/')[1]));
    assert.equal(totals.size, 1, `${dir} has mixed shard totals`);
    const total = Number([...totals][0]);
    const indices = entries.map((e) => Number(e.shard.split('/')[0]));
    assert.deepEqual(
      indices.toSorted((a, b) => a - b),
      Array.from({ length: total }, (_, i) => i + 1),
      `${dir} shards are not contiguous`,
    );
  }
});

test('shard counts honor SHARD_COUNTS clamped to the unit count', () => {
  const { include } = buildMatrix();
  const byDir = new Map();
  for (const entry of include) {
    byDir.set(entry.dir, (byDir.get(entry.dir) ?? 0) + 1);
  }
  for (const [dir, count] of byDir) {
    const expected = SHARD_COUNTS[dir] ?? 1;
    assert.ok(
      count <= expected,
      `${dir} emitted ${count} shards > SHARD_COUNTS ${expected}`,
    );
    assert.ok(count >= 1, `${dir} emitted no shards`);
  }
});

test('report names match the CI artifact convention', () => {
  const { include } = buildMatrix();
  for (const entry of include) {
    const [index, total] = entry.shard.split('/').map(Number);
    const slug = entry.workspace.replace(/^@/, '').replaceAll('/', '-');
    const expected = total > 1 ? `${slug}-${index}` : slug;
    assert.equal(entry.report, expected, `${entry.dir} ${entry.shard}`);
  }
});

test('buildMatrix is deterministic across calls', () => {
  assert.deepEqual(buildMatrix(), buildMatrix());
});

test('summary reports one line per workspace', () => {
  const { summary } = buildMatrix();
  assert.equal(summary.length, Object.keys(MUTATION_WORKSPACES).length);
  for (const line of summary) {
    assert.match(line, /files \/ \d+ units -> \d+ shards/);
  }
});
