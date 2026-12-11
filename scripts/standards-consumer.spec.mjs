// Repo-local spec for the vendored verify-all / check-tree /
// verify-step-runner gates. Canonical specs live in dev-standards
// (gates/*.spec.mjs, vendored into scripts/) and stay consumer-agnostic;
// assertions that depend on THIS repo's standards.config.json verify.suites,
// package.json scripts, or scripts/tree-rules/ live here instead.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { runTreeCheck } from './check-tree.mjs';
import { ROOT } from './repo-root.mjs';
import {
  VERIFY_ALL_STEPS,
  VERIFY_PUSH_STEPS,
  VERIFY_SUITES,
} from './verify-all.mjs';
import { runStep } from './verify-step-runner.mjs';

const pkgScripts = JSON.parse(
  readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
).scripts;
const VERIFY_ALL_SCRIPT = 'verify-all.mjs';
const SUITE_FLAG = '--suite';
const PUSH_SUITE = 'push';

test('verify:* npm scripts delegate to the runner', () => {
  assert.ok(pkgScripts['verify-all'].includes(VERIFY_ALL_SCRIPT));
  assert.ok(
    pkgScripts['verify-push'].includes(
      `${VERIFY_ALL_SCRIPT} ${SUITE_FLAG} ${PUSH_SUITE}`,
    ),
  );
});

test('push suite is the verify-push step set', () => {
  assert.equal(VERIFY_SUITES.push, VERIFY_PUSH_STEPS);
  assert.ok(VERIFY_PUSH_STEPS.length < VERIFY_ALL_STEPS.length);
  // The coverage ratchet is CI-only: it lives in suite `all` and no
  // longer appears in `push` (or anywhere local/pre-push).
  const pushOnly = VERIFY_PUSH_STEPS.filter(
    (s) => !VERIFY_ALL_STEPS.some((a) => a.name === s.name),
  );
  assert.deepEqual(
    pushOnly.map((s) => s.name),
    [],
  );
  assert.ok(!VERIFY_PUSH_STEPS.some((s) => s.name === 'check-diff-coverage'));
});

test('parallel suite marks output-consuming steps with prerequisites', () => {
  const build = VERIFY_ALL_STEPS.find((step) => step.name === 'build');
  const bundle = VERIFY_ALL_STEPS.find(
    (step) => step.name === 'check-bundle-budget',
  );
  assert.deepEqual(bundle.dependsOn, [build.id]);

  // check-diff-coverage consumes every coverage artifact, so it must
  // wait on all coverage producers plus the V8 scripts run.
  const coverage = VERIFY_ALL_STEPS.find(
    (step) => step.name === 'check-diff-coverage',
  );
  const depNames = coverage.dependsOn.map(
    (id) => VERIFY_ALL_STEPS.find((s) => s.id === id)?.name,
  );
  const coverageStep = 'check-coverage';
  assert.deepEqual(depNames.toSorted(), [
    coverageStep,
    coverageStep,
    coverageStep,
    coverageStep,
    'check-scripts',
  ]);
});

test('runStep executes a real quick script and captures its result', async () => {
  const step = { name: 'check-script-orchestration', args: [] };
  const result = await runStep(step);
  assert.equal(result.step, step);
  assert.equal(result.code, 0);
  assert.match(result.tail, /script orchestration: passed/);
});

// Loads every scripts/tree-rules/*.mjs module and runs the engine against
// the real repo - proves the shipped rules parse and the tree stays clean.
test('real tree: all rule modules load and the repo passes', async () => {
  const { rules, violations, fileCount } = await runTreeCheck(ROOT);
  assert.ok(rules.length >= 6);
  assert.deepEqual(violations, []);
  assert.ok(fileCount > 0);
});
