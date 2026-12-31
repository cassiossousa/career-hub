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
const WORKSPACE_DIR = 'apps/job-tracker';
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
  const result = runDiff([WORKSPACE_DIR, '--dry-run']);
  // Either changed files exist (targets listed) or none do - both exit 0.
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    /Mutation targets \(apps\/job-tracker\):|No changed TypeScript/,
  );
});

test('foreign cwd still diffs the repo containing the script', () => {
  // Git is pinned to the repo root, so a temp cwd cannot redirect or
  // break the diff - the gate always measures its own repository.
  const dir = mkdtempSync(path.join(tmpdir(), 'mutdiff-'));
  try {
    const result = runDiff([WORKSPACE_DIR, '--dry-run'], dir);
    assert.equal(result.status, 0, result.stderr);
    assert.match(
      result.stdout,
      /Mutation targets \(apps\/job-tracker\):|No changed TypeScript/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('missing workspace arg prints usage and exits 1', () => {
  const result = runDiff([]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: node scripts\/check-mutation-diff\.mjs/);
});

function targetsOf(stdout) {
  return /: (.+)$/.exec(stdout)?.[1]?.split(',') ?? [];
}

test('--dry-run with --shard lists a subset of changed files', () => {
  const full = runDiff([WORKSPACE_DIR, '--dry-run']);
  const sharded = runDiff([WORKSPACE_DIR, '--dry-run', '--shard=1/4']);
  assert.equal(full.status, 0, full.stderr);
  assert.equal(sharded.status, 0, sharded.stderr);
  const fullSet = new Set(targetsOf(full.stdout));
  const shardTargets = targetsOf(sharded.stdout);
  for (const f of shardTargets) {
    assert.ok(fullSet.has(f), `${f} not in unsharded targets`);
  }
  assert.ok(shardTargets.length <= fullSet.size);
});
