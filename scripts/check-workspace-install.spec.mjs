// Tests for scripts/check-workspace-install.mjs - run with
// `node --test scripts/check-workspace-install.spec.mjs`.
// The happy path runs a real `npm install` + build in a temp copy - far too
// heavy for a unit spec and already exercised by CI deploy checks. The
// cheap falsification (unknown workspace) is what is covered here.
import assert from 'node:assert/strict';
import test from 'node:test';
import { runRepoScript } from './spec-helpers.mjs';

test('falsification: unknown app workspace exits 1 before npm runs', () => {
  const result = runRepoScript('scripts/check-workspace-install.mjs', [
    'definitely-not-an-app',
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown app workspace: definitely-not-an-app/);
});
