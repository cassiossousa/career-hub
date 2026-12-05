// Tests for scripts/verify-all.mjs - run with
// `node --test scripts/verify-all.spec.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  forwardedScriptFlags,
  liveProgress,
  npmScriptArgs,
  parseArgs,
  stepLabel,
  VERIFY_ALL_STEPS,
  VERIFY_PUSH_STEPS,
  VERIFY_SUITES,
} from './verify-all.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERIFY_ALL_SCRIPT = 'verify-all.mjs';
const VERIFY_RUNNER = VERIFY_ALL_SCRIPT;
const SUITE_FLAG = '--suite';
const PUSH_SUITE = 'push';
const KEEP_GOING_FLAG = '--keep-going';
const PARALLEL_FLAG = '--parallel';
const FAST_CHECK = 'check-fast';
const TEST_COVERAGE = 'test-coverage';
const WORKSPACE_FLAG = '--workspace';
const UI_WORKSPACE = '@career-hub/ui';

const pkgScripts = JSON.parse(
  readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
).scripts;

function captureLogs(action) {
  const output = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (line) => output.push(line);
  console.error = (line) => output.push(line);
  try {
    action();
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
  return output.join('\n');
}

test('every suite step names a real package.json script', () => {
  // Drift falsification: if a step is renamed/removed in package.json this
  // fails - the runner would otherwise spawn `npm run <missing>` forever.
  for (const steps of Object.values(VERIFY_SUITES)) {
    const missing = steps.filter((s) => !(s.name in pkgScripts));
    assert.deepEqual(missing, []);
  }
});

test('verify:* npm scripts delegate to the runner', () => {
  assert.ok(pkgScripts['verify-all'].includes(VERIFY_RUNNER));
  assert.ok(
    pkgScripts['verify-push'].includes(
      `${VERIFY_RUNNER} --suite ${PUSH_SUITE}`,
    ),
  );
});

test('parseArgs defaults to fail-fast, suite all, and accepts flags', () => {
  assert.deepEqual(parseArgs([]), {
    keepGoing: false,
    suite: 'all',
    prioritized: [],
  });
  assert.deepEqual(parseArgs([KEEP_GOING_FLAG]), {
    keepGoing: true,
    suite: 'all',
    prioritized: [],
  });
  assert.deepEqual(parseArgs([SUITE_FLAG, PUSH_SUITE, KEEP_GOING_FLAG]), {
    keepGoing: true,
    suite: 'push',
    prioritized: [],
  });
  assert.deepEqual(parseArgs([KEEP_GOING_FLAG, PARALLEL_FLAG]), {
    keepGoing: true,
    suite: 'all',
    parallel: true,
    prioritized: [],
  });
  assert.deepEqual(parseArgs([PARALLEL_FLAG]), {
    keepGoing: false,
    suite: 'all',
    parallel: true,
    prioritized: [],
  });
});

test('parseArgs rejects unknown arguments and suites', () => {
  assert.match(parseArgs(['--bogus']).error, /unknown argument/);
  assert.match(parseArgs([SUITE_FLAG, 'bogus']).error, /unknown suite/);
  assert.match(parseArgs([SUITE_FLAG]).error, /unknown suite/);
});

test('parallel flags cascade only to scripts that implement nested fan-out', () => {
  assert.deepEqual(
    npmScriptArgs(
      { name: FAST_CHECK, args: [] },
      { keepGoing: true, parallel: true },
    ),
    ['run', FAST_CHECK, '--', KEEP_GOING_FLAG, PARALLEL_FLAG],
  );
  assert.deepEqual(
    npmScriptArgs(
      {
        name: TEST_COVERAGE,
        args: [WORKSPACE_FLAG, UI_WORKSPACE],
      },
      { keepGoing: true, parallel: true },
    ),
    ['run', TEST_COVERAGE, WORKSPACE_FLAG, UI_WORKSPACE],
  );
  assert.deepEqual(
    forwardedScriptFlags(
      { name: FAST_CHECK, args: [] },
      { keepGoing: true, parallel: true },
    ),
    [KEEP_GOING_FLAG, PARALLEL_FLAG],
  );
  assert.deepEqual(
    forwardedScriptFlags(
      {
        name: TEST_COVERAGE,
        args: [WORKSPACE_FLAG, UI_WORKSPACE],
      },
      { keepGoing: true, parallel: true },
    ),
    [],
  );
  assert.deepEqual(
    forwardedScriptFlags(
      { name: 'lint', args: [] },
      { keepGoing: true, parallel: true },
    ),
    [],
  );
});

test('push suite is the verify-push step set', () => {
  assert.equal(VERIFY_SUITES.push, VERIFY_PUSH_STEPS);
  assert.ok(VERIFY_PUSH_STEPS.length < VERIFY_ALL_STEPS.length);
  assert.ok(
    VERIFY_PUSH_STEPS.every((s) =>
      VERIFY_ALL_STEPS.some((a) => a.name === s.name),
    ),
  );
});

test('parallel suite marks output-consuming steps with prerequisites', () => {
  const build = VERIFY_ALL_STEPS.find((step) => step.name === 'build');
  const bundle = VERIFY_ALL_STEPS.find(
    (step) => step.name === 'check-bundle-budget',
  );
  const coverage = VERIFY_ALL_STEPS.find(
    (step) => step.name === 'check-diff-coverage',
  );
  assert.deepEqual(bundle.dependsOn, [build.id]);
  const coverageInputs = VERIFY_ALL_STEPS.filter(
    (step) => step.name === 'test-scripts' || step.name === TEST_COVERAGE,
  ).map((step) => step.id);
  assert.deepEqual(coverage.dependsOn, coverageInputs);
});

test('stepLabel renders the npm invocation', () => {
  assert.equal(stepLabel({ name: 'lint', args: [] }), 'npm run lint');
  assert.equal(
    stepLabel({
      name: TEST_COVERAGE,
      args: ['--workspace', '@career-hub/ui'],
    }),
    'npm run test-coverage --workspace @career-hub/ui',
  );
});

test('liveProgress renders completed steps as they finish', () => {
  const output = captureLogs(() => {
    liveProgress().onDone({
      step: { name: 'lint', args: [] },
      code: 0,
      ms: 1,
      tail: '',
    });
  });
  assert.match(output, /ok +npm run lint \(1ms\)/);
});

test('liveProgress renders blocked jobs from the scheduler result', () => {
  const output = captureLogs(() => {
    liveProgress().onDone({
      job: { name: 'typecheck', args: [] },
      code: 0,
      ms: 0,
      tail: 'not run because prerequisite(s) failed: build',
    });
  });
  assert.match(output, /NOT RUN npm run typecheck \(0ms\)/);
  assert.match(output, /not run because prerequisite\(s\) failed: build/);
});
