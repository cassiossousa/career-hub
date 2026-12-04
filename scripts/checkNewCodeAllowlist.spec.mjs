// Tests for scripts/checkNewCodeAllowlist.mjs - run with
// `node --test scripts/checkNewCodeAllowlist.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  allowlistEntryAppliesTo,
  allowlistMatches,
  parseAllowlist,
} from './checkNewCodeAllowlist.mjs';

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
      JSON.stringify([
        { path: ' scripts/x.mjs ', reason: ' because ' },
        {
          path: 'scripts/y.mjs',
          reason: 'coverage is unavailable',
          scope: 'diff-coverage',
        },
      ]),
    );
    const { entries, errors } = parseAllowlist(root);
    assert.deepEqual(errors, []);
    assert.deepEqual(entries, [
      { path: 'scripts/x.mjs', reason: 'because' },
      {
        path: 'scripts/y.mjs',
        reason: 'coverage is unavailable',
        scope: 'diff-coverage',
      },
    ]);
  });
});

test('scoped entries apply only to their gate while unscoped entries stay shared', () => {
  const diffCoverage = {
    path: TARGET,
    reason: 'no coverage artifact',
    scope: 'diff-coverage',
  };
  const testMapping = {
    path: TARGET,
    reason: 'no mapped spec',
    scope: 'test-mapping',
  };
  const unscoped = { path: TARGET, reason: 'shared exception' };

  assert.equal(allowlistEntryAppliesTo(diffCoverage, 'diff-coverage'), true);
  assert.equal(allowlistEntryAppliesTo(diffCoverage, 'test-mapping'), false);
  assert.equal(allowlistEntryAppliesTo(testMapping, 'diff-coverage'), false);
  assert.equal(allowlistEntryAppliesTo(testMapping, 'test-mapping'), true);
  assert.equal(allowlistEntryAppliesTo(unscoped, 'diff-coverage'), true);
  assert.equal(allowlistEntryAppliesTo(unscoped, 'test-mapping'), true);
});

test('parseAllowlist rejects malformed scopes', () => {
  withRoot((root) => {
    writeFileSync(
      path.join(root, ALLOWLIST_FILE),
      JSON.stringify([
        { path: TARGET, reason: 'unknown scope', scope: 'coverage' },
      ]),
    );
    const { entries, errors } = parseAllowlist(root);
    assert.deepEqual(entries, []);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /entry 0 has invalid "scope"/);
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
