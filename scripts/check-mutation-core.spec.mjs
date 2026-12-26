// Tests for scripts/check-mutation-core.mjs - run with
// `node --test scripts/check-mutation-core.spec.mjs`.
// Only the --dry-run path is exercised: a real run spawns Stryker, which is
// covered by the mutation gates themselves, not unit specs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { runRepoScript } from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-mutation-core.mjs';
const WORKSPACE_DIR = 'apps/job-tracker';

function runCore(args) {
  return runRepoScript(SCRIPT, args);
}

test('--dry-run prints the workspace core globs and exits 0', () => {
  const result = runCore([WORKSPACE_DIR, '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    /Mutation targets \(apps\/job-tracker\): src\/services\/\*\*/,
  );
});

test('missing workspace arg prints usage and exits 1', () => {
  const result = runCore([]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: node scripts\/check-mutation-core\.mjs/);
});

test('--dry-run with --shard reports the shard target count', () => {
  const result = runCore([WORKSPACE_DIR, '--dry-run', '--shard=1/4']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stdout,
    /Mutation targets \(apps\/job-tracker, shard 1\/4\): \d+ targets/,
  );
});

test('invalid --shard exits 1', () => {
  const result = runCore([WORKSPACE_DIR, '--dry-run', '--shard=bogus']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Invalid --shard value/);
});

test('unknown workspace exits 1', () => {
  const result = runCore(['apps/not-a-workspace', '--dry-run']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: node scripts\/check-mutation-core\.mjs/);
});
