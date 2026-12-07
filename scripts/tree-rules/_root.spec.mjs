import assert from 'node:assert/strict';
import test from 'node:test';

import rule from './_root.mjs';

test('root rule allows the pre-push orchestrator folder', () => {
  assert.ok(rule.dirs.includes('scripts/pre-push'));
  assert.ok(rule.files.includes('scripts/pre-push/*.mjs'));
});
