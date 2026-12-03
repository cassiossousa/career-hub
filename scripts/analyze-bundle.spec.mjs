// Tests for scripts/analyze-bundle.mjs - run with
// `node --test scripts/analyze-bundle.spec.mjs`.
// Only the fast argument-validation exits are exercised: a real run shells
// out to `npm run build` + source-map-explorer, which is a manual dev tool,
// not gate behavior.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './repo-root.mjs';

const SCRIPT = path.join(ROOT, 'scripts', 'analyze-bundle.mjs');

function runAnalyze(args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
  });
}

test('missing appDir prints usage and exits 1', () => {
  const result = runAnalyze([]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: node scripts\/analyze-bundle\.mjs/);
});

test('falsification: non-workspace path exits before any build', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'bundle-analyze-'));
  try {
    const result = runAnalyze([dir]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /not an app workspace/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
