// Tests for scripts/check-mutation-core.mjs - run with
// `node --test scripts/check-mutation-core.spec.mjs`.
// Only the --dry-run path is exercised: a real run spawns Stryker, which is
// covered by the mutation gates themselves, not unit specs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './repo-root.mjs';

const SCRIPT = path.join(ROOT, 'scripts', 'check-mutation-core.mjs');

function runCore(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
  });
}

test('--dry-run prints the workspace core globs and exits 0', () => {
  const result = runCore(['apps/job-tracker', '--dry-run']);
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

test('unknown workspace exits 1', () => {
  const result = runCore(['apps/not-a-workspace', '--dry-run']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: node scripts\/check-mutation-core\.mjs/);
});
