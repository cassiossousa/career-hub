// Tests for scripts/checkNewCodeAllowlist.mjs - run with
// `node --test scripts/checkNewCodeAllowlist.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { allowlistMatches, parseAllowlist } from './checkNewCodeAllowlist.mjs';

const TARGET = 'scripts/foo.mjs';
const ALLOWLIST_FILE = '.regression-gate-allowlist.json';

function withRoot(fn) {
  const root = mkdtempSync(path.join(tmpdir(), 'allowlist-'));
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('allowlistMatches matches exact paths and directory prefixes', () => {
  assert.equal(allowlistMatches(TARGET, TARGET), true);
  assert.equal(allowlistMatches(TARGET, 'scripts/'), true);
  assert.equal(allowlistMatches(TARGET, 'other/'), false);
  assert.equal(allowlistMatches(TARGET, 'scripts'), false);
});

test('parseAllowlist returns empty when the file is absent', () => {
  withRoot((root) => {
    assert.deepEqual(parseAllowlist(root), { entries: [], errors: [] });
  });
});

test('parseAllowlist reads and trims valid entries', () => {
  withRoot((root) => {
    writeFileSync(
      path.join(root, ALLOWLIST_FILE),
      JSON.stringify([{ path: ' scripts/x.mjs ', reason: ' because ' }]),
    );
    const { entries, errors } = parseAllowlist(root);
    assert.deepEqual(errors, []);
    assert.deepEqual(entries, [{ path: 'scripts/x.mjs', reason: 'because' }]);
  });
});

test('parseAllowlist rejects invalid JSON and non-array roots', () => {
  withRoot((root) => {
    const file = path.join(root, ALLOWLIST_FILE);
    writeFileSync(file, '{not json');
    assert.deepEqual(parseAllowlist(root).errors, [
      '.regression-gate-allowlist.json: invalid JSON',
    ]);
    writeFileSync(file, '{"a":1}');
    assert.deepEqual(parseAllowlist(root).errors, [
      '.regression-gate-allowlist.json: must be a JSON array',
    ]);
  });
});

test('parseAllowlist flags entries missing path or reason', () => {
  withRoot((root) => {
    writeFileSync(
      path.join(root, ALLOWLIST_FILE),
      JSON.stringify([{ path: 'x' }, { reason: 'y' }, 'junk', null]),
    );
    const { entries, errors } = parseAllowlist(root);
    assert.equal(entries.length, 0);
    assert.equal(errors.length, 4);
    assert.match(errors[0], /entry 0 needs non-empty "path" and "reason"/);
  });
});
