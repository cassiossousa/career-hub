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
