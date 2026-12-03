// Tests for scripts/check-workspace-install.mjs - run with
// `node --test scripts/check-workspace-install.spec.mjs`.
// The happy path runs a real `npm install` + build in a temp copy - far too
// heavy for a unit spec and already exercised by CI deploy checks. The
// cheap falsification (unknown workspace) is what is covered here.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './repo-root.mjs';

const SCRIPT = path.join(ROOT, 'scripts', 'check-workspace-install.mjs');

test('falsification: unknown app workspace exits 1 before npm runs', () => {
  const result = spawnSync(
    process.execPath,
    [SCRIPT, 'definitely-not-an-app'],
    { cwd: ROOT, encoding: 'utf8' },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown app workspace: definitely-not-an-app/);
});
