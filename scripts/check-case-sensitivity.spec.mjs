// Tests for scripts/check-case-sensitivity.mjs - run with
// `node --test scripts/check-case-sensitivity.spec.mjs`.
// The gate shells out to `git ls-files` in its cwd, so each test builds a
// throwaway git repo and spawns the script there.
import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { runRepoScript, withGitRepo } from './spec-helpers.mjs';

const PREFIX = 'case-check-';

const runGate = (cwd) =>
  runRepoScript('scripts/check-case-sensitivity.mjs', [], { cwd });

test('pass: tracked casing matches the working tree', () => {
  withGitRepo(PREFIX, { 'Foo.txt': 'x\n' }, (dir) => {
    const result = runGate(dir);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Case check OK/);
  });
});

test('falsification: index casing differing from disk fails', () => {
  withGitRepo(PREFIX, { 'foo.txt': 'x\n' }, (dir) => {
    // Remove the on-disk file and recreate it under different casing. On a
    // case-insensitive FS this leaves index 'foo.txt' vs disk 'FOO.txt'; on
    // a case-sensitive FS only FOO.txt exists - both mismatch.
    rmSync(path.join(dir, 'foo.txt'));
    writeFileSync(path.join(dir, 'FOO.txt'), 'x\n');
    const result = runGate(dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Case-sensitivity mismatch/);
    assert.match(result.stderr, /foo\.txt \(on disk: .*FOO\.txt\)/);
  });
});

test('pass: untracked files are not checked', () => {
  withGitRepo(PREFIX, { 'foo.txt': 'x\n' }, (dir) => {
    writeFileSync(path.join(dir, 'BAR.txt'), 'untracked\n');
    const result = runGate(dir);
    assert.equal(result.status, 0, result.stderr);
  });
});
