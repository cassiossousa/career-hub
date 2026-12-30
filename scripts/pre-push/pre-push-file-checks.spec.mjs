// Tests for scripts/prepushFileChecks.mjs - run with
// `node --test scripts/prepushFileChecks.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { classifyFile, planFileChecks } from './pre-push-file-checks.mjs';

test('classifyFile routes code files to all five tools', () => {
  assert.deepEqual([...classifyFile('src/app/main.tsx')].toSorted(), [
    'biome',
    'eslint',
    'oxlint',
    'prettier',
    'secretlint',
  ]);
});

test('classifyFile treats .env paths as secretlint-only', () => {
  assert.deepEqual([...classifyFile('apps/demo/.env.local')], ['secretlint']);
});

test('classifyFile routes styles to prettier+biome only', () => {
  assert.deepEqual([...classifyFile('src/styles/global.css')].toSorted(), [
    'biome',
    'prettier',
  ]);
});

test('classifyFile routes docs and data to prettier+secretlint', () => {
  assert.deepEqual([...classifyFile('docs/guide.md')].toSorted(), [
    'prettier',
    'secretlint',
  ]);
});

test('classifyFile ignores unknown extensions', () => {
  assert.equal(classifyFile('assets/logo.png').size, 0);
});

test('planFileChecks groups files per tool into chunked jobs', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'prepush-'));
  try {
    const jobs = planFileChecks(['src/a.ts', 'src/b.ts'], root);
    const byTool = new Map(jobs.map((j) => [j.name, j]));
    assert.equal(jobs.length, 5);
    assert.equal(byTool.get('prettier').fileCount, 2);
    assert.equal(byTool.get('prettier').scope, 'repo-wide');
    assert.ok(byTool.get('oxlint').argv.includes('--deny-warnings'));
    assert.ok(byTool.get('biome').argv.includes('check'));
    assert.ok(byTool.get('eslint').argv[1].endsWith('eslint.js'));
    assert.ok(byTool.get('eslint').timeoutMs > 120_000);
    assert.deepEqual(byTool.get('secretlint').argv.slice(2), [
      'src/a.ts',
      'src/b.ts',
    ]);
    for (const job of jobs) {
      assert.equal(job.cwd, root);
      assert.ok(job.argv[1].includes('node_modules'));
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('planFileChecks emits no jobs for unclassified files', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'prepush-'));
  try {
    assert.deepEqual(planFileChecks(['assets/logo.png'], root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('planFileChecks skips oxlint/biome for tool-ignored generated files', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'prepush-'));
  try {
    const jobs = planFileChecks(
      ['apps/job-tracker/src/services/api/generated/openapi.ts'],
      root,
    );
    const keys = jobs.map((job) => `${job.scope}:${job.name}`);
    assert.ok(!keys.includes('apps/job-tracker:oxlint'));
    assert.ok(!keys.includes('apps/job-tracker:biome'));
    assert.ok(!keys.includes('apps/job-tracker:eslint'));
    assert.ok(keys.includes('apps/job-tracker:prettier'));
    assert.ok(keys.includes('apps/job-tracker:secretlint'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('planFileChecks scopes jobs to each workspace and uses workspace-relative paths', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'prepush-'));
  try {
    const jobs = planFileChecks(
      ['apps/job-tracker/src/a.ts', 'packages/ui/components/Button.tsx'],
      root,
    );
    const jobTracker = jobs.find(
      (job) => job.scope === 'apps/job-tracker' && job.name === 'prettier',
    );
    const ui = jobs.find(
      (job) => job.scope === 'packages/ui' && job.name === 'prettier',
    );
    assert.equal(jobTracker?.cwd, path.join(root, 'apps/job-tracker'));
    assert.deepEqual(jobTracker?.argv.slice(2, 5), [
      '--check',
      '--ignore-path',
      path.join(root, '.prettierignore'),
    ]);
    assert.ok(jobTracker?.argv.includes('src/a.ts'));
    assert.equal(ui?.cwd, path.join(root, 'packages/ui'));
    assert.ok(ui?.argv.includes('components/Button.tsx'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
