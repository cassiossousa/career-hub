// Tests for scripts/check-mutation-diff.mjs - run with
// `node --test scripts/check-mutation-diff.spec.mjs`.
// --dry-run resolves targets without spawning Stryker; the git diff runs in
// the spawned cwd, so a non-repo cwd exercises the failure path.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runRepoScript } from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-mutation-diff.mjs';
const PACKAGE_JSON = JSON.parse(
  readFileSync(path.resolve('package.json'), 'utf8'),
);

test('npm command routes through the named verification plan', () => {
  assert.equal(
    PACKAGE_JSON.scripts['check-mutation-diff'],
    'node scripts/run-script-plan.mjs check-mutation-diff',
  );
});

function runDiff(args, cwd) {
  return runRepoScript(SCRIPT, args, cwd === undefined ? {} : { cwd });
}

test('--dry-run in the repo resolves changed-file targets', () => {
  const result = runDiff(['apps/job-tracker', '--dry-run']);
  // Either changed files exist (targets listed) or none do - both exit 0.
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    /Mutation targets \(apps\/job-tracker\):|No changed TypeScript/,
  );
});

test('falsification: cwd without git history fails instead of mutating', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mutdiff-'));
  try {
    const result = runDiff(['apps/job-tracker', '--dry-run'], dir);
    assert.notEqual(result.status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('missing workspace arg prints usage and exits 1', () => {
  const result = runDiff([]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: node scripts\/check-mutation-diff\.mjs/);
});

test('--dry-run with --shard lists a subset of changed files', () => {
  const full = runDiff(['apps/job-tracker', '--dry-run']);
  const sharded = runDiff(['apps/job-tracker', '--dry-run', '--shard=1/4']);
  assert.equal(full.status, 0, full.stderr);
  assert.equal(sharded.status, 0, sharded.stderr);
  const fullTargets = /: (.+)$/.exec(full.stdout)?.[1] ?? '';
  const shardTargets = /: (.+)$/.exec(sharded.stdout)?.[1] ?? '';
  // Shard output is either an empty exit or a strict subset of full targets.
  if (fullTargets && shardTargets) {
    const fullSet = new Set(fullTargets.split(','));
    for (const f of shardTargets.split(',')) {
      assert.ok(fullSet.has(f), `${f} not in unsharded targets`);
    }
    assert.ok(shardTargets.split(',').length <= fullTargets.split(',').length);
  }
});
