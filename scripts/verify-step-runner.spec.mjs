import assert from 'node:assert/strict';
import test from 'node:test';
import { LONG_RUNNING_JOB_TIMEOUT_MS } from './script-orchestrator.mjs';
import { formatReport } from './verify-all.mjs';
import {
  npmInvocation,
  runStep,
  runSteps,
  timeoutForStep,
} from './verify-step-runner.mjs';

const fakeSteps = [
  { name: 'a', args: [] },
  { name: 'b', args: [] },
  { name: 'c', args: [] },
];

test('npmInvocation supports npm-cli and Windows shell fallbacks', () => {
  assert.deepEqual(npmInvocation(['run', 'check'], 'npm-cli.js'), {
    argv: [process.execPath, 'npm-cli.js', 'run', 'check'],
  });
  assert.deepEqual(npmInvocation(['run', 'check'], ''), {
    argv: [process.platform === 'win32' ? 'npm.cmd' : 'npm', 'run', 'check'],
    shell: process.platform === 'win32',
  });
});

test('long-running verification steps receive the extended timeout', () => {
  assert.equal(
    timeoutForStep({ name: 'test:scripts' }),
    LONG_RUNNING_JOB_TIMEOUT_MS,
  );
  assert.equal(timeoutForStep({ name: 'check:fast' }), undefined);
});

test('runStep executes a real quick script and captures its result', async () => {
  const step = { name: 'check:orchestration', args: [] };
  const result = await runStep(step);

  assert.equal(result.step, step);
  assert.equal(result.code, 0);
  assert.match(result.tail, /script orchestration: passed/);
});

function fakeRun(codes) {
  const calls = [];
  const run = async (step) => {
    calls.push(step.name);
    const index = fakeSteps.findIndex((item) => item.name === step.name);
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

test('sequential keep-going skips steps whose prerequisites failed', async () => {
  const calls = [];
  const steps = [
    { id: 'build', name: 'build', args: [] },
    { id: 'lint', name: 'lint', args: [] },
    { id: 'bundle', name: 'check:bundle', args: [], dependsOn: ['build'] },
  ];
  const run = async (step) => {
    calls.push(step.id);
    return { step, code: step.id === 'build' ? 1 : 0, ms: 1, tail: '' };
  };
  const result = await runSteps(steps, { keepGoing: true, run });

  assert.deepEqual(calls, ['build', 'lint']);
  assert.equal(result.results.length, steps.length);
});

test('parallel keep-going runs every step concurrently', async () => {
  let active = 0;
  let maxActive = 0;
  const calls = [];
  const run = async (step) => {
    calls.push(step.name);
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    const index = fakeSteps.findIndex(
      (candidate) => candidate.name === step.name,
    );
    return { step, code: index === 1 ? 1 : 0, ms: 5, tail: '' };
  };
  const { results, failed } = await runSteps(fakeSteps, {
    keepGoing: true,
    parallel: true,
    run,
  });
  assert.equal(results.length, 3);
  assert.equal(failed, 1);
  assert.equal(maxActive, 3);
  assert.deepEqual(calls.toSorted(), ['a', 'b', 'c']);
});

test('parallel verification waits for build and coverage prerequisites', async () => {
  const completed = new Set();
  const steps = [
    { id: 'build', name: 'build', args: [] },
    { id: 'scripts', name: 'test:scripts', args: [] },
    {
      id: 'coverage',
      name: 'test:cov',
      args: ['--workspace', '@career-hub/ui'],
    },
    { id: 'bundle', name: 'check:bundle', args: [], dependsOn: ['build'] },
    {
      id: 'diff-coverage',
      name: 'check:diff-coverage',
      args: [],
      dependsOn: ['scripts', 'coverage'],
    },
  ];
  const run = async (step) => {
    if (step.name === 'check:bundle') assert.ok(completed.has('build'));
    if (step.name === 'check:diff-coverage') {
      assert.ok(completed.has('test:scripts'));
      assert.ok(completed.has('test:cov'));
    }
    await new Promise((resolve) => setTimeout(resolve, 2));
    completed.add(step.name);
    return { step, code: 0, ms: 2, tail: '' };
  };
  const result = await runSteps(steps, {
    keepGoing: true,
    parallel: true,
    run,
  });
  assert.equal(result.failed, 0);
  assert.equal(result.results.length, steps.length);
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
