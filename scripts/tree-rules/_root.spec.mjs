import assert from 'node:assert/strict';
import test from 'node:test';

import rule from './_root.mjs';

test('root rule allows the pre-push orchestrator folder', () => {
  assert.ok(rule.dirs.includes('scripts/pre-push'));
  assert.ok(rule.files.includes('scripts/pre-push/*.mjs'));
});

test('root rule allows the CodeQL config folder', () => {
  assert.ok(rule.dirs.includes('.github/codeql'));
  assert.ok(rule.files.includes('.github/codeql/*'));
});

test('root rule allows the exemplars registry folder', () => {
  assert.ok(rule.dirs.includes('.agents/exemplars'));
  assert.ok(rule.files.includes('.agents/exemplars/*'));
});
