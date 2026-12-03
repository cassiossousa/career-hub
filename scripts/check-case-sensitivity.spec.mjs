// Tests for scripts/check-case-sensitivity.mjs - run with
// `node --test scripts/check-case-sensitivity.spec.mjs`.
// The gate shells out to `git ls-files` in its cwd, so each test builds a
// throwaway git repo and spawns the script there.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(
  new URL('./check-case-sensitivity.mjs', import.meta.url),
);

function makeRepo(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'case-check-'));
  execFileSync('git', ['init', '-q'], { cwd: dir });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), content);
  }
  execFileSync('git', ['add', '-A'], { cwd: dir });
  return dir;
}

function runGate(cwd) {
  return spawnSync(process.execPath, [SCRIPT], { cwd, encoding: 'utf8' });
}

test('pass: tracked casing matches the working tree', () => {
  const dir = makeRepo({ 'Foo.txt': 'x\n' });
  try {
    const result = runGate(dir);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Case check OK/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('falsification: index casing differing from disk fails', () => {
  const dir = makeRepo({ 'foo.txt': 'x\n' });
  try {
    // Remove the on-disk file and recreate it under different casing. On a
    // case-insensitive FS this leaves index 'foo.txt' vs disk 'FOO.txt'; on
    // a case-sensitive FS only FOO.txt exists - both mismatch.
    rmSync(path.join(dir, 'foo.txt'));
    writeFileSync(path.join(dir, 'FOO.txt'), 'x\n');
    const result = runGate(dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Case-sensitivity mismatch/);
    assert.match(result.stderr, /foo\.txt \(on disk: .*FOO\.txt\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pass: untracked files are not checked', () => {
  const dir = makeRepo({ 'foo.txt': 'x\n' });
  try {
    writeFileSync(path.join(dir, 'BAR.txt'), 'untracked\n');
    const result = runGate(dir);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
