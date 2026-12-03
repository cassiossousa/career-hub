// Tests for scripts/analyze-bundle.mjs - run with
// `node --test scripts/analyze-bundle.spec.mjs`.
// Only the fast argument-validation exits are exercised: a real run shells
// out to `npm run build` + source-map-explorer, which is a manual dev tool,
// not gate behavior.
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeTmpRoot, runRepoScript } from './spec-helpers.mjs';

const SCRIPT = 'scripts/analyze-bundle.mjs';

function runAnalyze(args) {
  return runRepoScript(SCRIPT, args);
}

test('missing appDir prints usage and exits 1', () => {
  const result = runAnalyze([]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage: node scripts\/analyze-bundle\.mjs/);
});

test('falsification: non-workspace path exits before any build', () => {
  const dir = makeTmpRoot('bundle-analyze-');
  const result = runAnalyze([dir]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not an app workspace/);
});
