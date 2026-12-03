// Tests for scripts/verify-all.mjs - run with
// `node --test scripts/verify-all.spec.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  formatReport,
  parseArgs,
  runSteps,
  stepLabel,
  VERIFY_ALL_STEPS,
  VERIFY_PUSH_STEPS,
  VERIFY_SUITES,
} from './verify-all.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const pkgScripts = JSON.parse(
  readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
).scripts;

test('every suite step names a real package.json script', () => {
  // Drift falsification: if a step is renamed/removed in package.json this
  // fails - the runner would otherwise spawn `npm run <missing>` forever.
  for (const steps of Object.values(VERIFY_SUITES)) {
    const missing = steps.filter((s) => !(s.name in pkgScripts));
    assert.deepEqual(missing, []);
  }
});

test('verify:* npm scripts delegate to the runner', () => {
  assert.match(pkgScripts['verify:all'], /verify-all\.mjs/);
  assert.match(pkgScripts['verify:push'], /verify-all\.mjs --suite push/);
});

test('parseArgs defaults to fail-fast, suite all, and accepts flags', () => {
  assert.deepEqual(parseArgs([]), { keepGoing: false, suite: 'all' });
  assert.deepEqual(parseArgs(['--keep-going']), {
    keepGoing: true,
    suite: 'all',
  });
  assert.deepEqual(parseArgs(['--suite', 'push', '--keep-going']), {
    keepGoing: true,
    suite: 'push',
  });
});

test('parseArgs rejects unknown arguments and suites', () => {
  assert.match(parseArgs(['--bogus']).error, /unknown argument/);
  assert.match(parseArgs(['--suite', 'bogus']).error, /unknown suite/);
  assert.match(parseArgs(['--suite']).error, /unknown suite/);
});

test('push suite is the verify:push step set', () => {
  assert.equal(VERIFY_SUITES.push, VERIFY_PUSH_STEPS);
  assert.ok(VERIFY_PUSH_STEPS.length < VERIFY_ALL_STEPS.length);
  assert.ok(
    VERIFY_PUSH_STEPS.every((s) =>
      VERIFY_ALL_STEPS.some((a) => a.name === s.name),
    ),
  );
});

test('stepLabel renders the npm invocation', () => {
  assert.equal(stepLabel({ name: 'lint', args: [] }), 'npm run lint');
  assert.equal(
    stepLabel({ name: 'test:cov', args: ['--workspace', '@career-hub/ui'] }),
    'npm run test:cov --workspace @career-hub/ui',
  );
});

const fakeSteps = [
  { name: 'a', args: [] },
  { name: 'b', args: [] },
  { name: 'c', args: [] },
];

function fakeRun(codes) {
  const calls = [];
  const run = async (step) => {
    calls.push(step.name);
    const index = fakeSteps.findIndex((s) => s.name === step.name);
    return {
      step,
      code: codes[index] ?? 0,
      ms: 1,
      tail: codes[index] ? 'boom output' : '',
    };
  };
  return { run, calls };
}

test('fail-fast stops at the first failing step', async () => {
  const { run, calls } = fakeRun([0, 1, 0]);
  const { results, failed } = await runSteps(fakeSteps, { run });
  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(results.length, 2);
  assert.equal(failed, 1);
});

test('keep-going runs every step and counts all failures', async () => {
  const { run, calls } = fakeRun([0, 1, 1]);
  const { results, failed } = await runSteps(fakeSteps, {
    keepGoing: true,
    run,
  });
  assert.deepEqual(calls, ['a', 'b', 'c']);
  assert.equal(results.length, 3);
  assert.equal(failed, 2);
});

test('formatReport marks failures, shows output tail, and counts skips', () => {
  const results = [
    { step: fakeSteps[0], code: 0, ms: 5, tail: '' },
    { step: fakeSteps[1], code: 1, ms: 7, tail: 'line1\nboom output' },
  ];
  const report = formatReport(results, { keepGoing: false, total: 3 });
  assert.match(report, /ok +npm run a \(5ms\)/);
  assert.match(report, /FAIL npm run b \(7ms\)/);
  assert.match(report, /boom output/);
  assert.match(report, /1 step\(s\) failed \(1 step\(s\) not run\)/);
});

test('formatReport keep-going reports all steps passed', () => {
  const results = [{ step: fakeSteps[0], code: 0, ms: 1, tail: '' }];
  const report = formatReport(results, { keepGoing: true, total: 1 });
  assert.match(report, /all 1 step\(s\) passed/);
});
