// Tests for scripts/script-orchestrator.mjs - run with
// `node --test scripts/script-orchestrator.spec.mjs`.
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import {
  formatJobLabel,
  isMainModule,
  resolveConcurrency,
  runJob,
  runParallel,
  runPlan,
  runSequential,
} from './script-orchestrator.mjs';

test('isMainModule matches only the resolved entry script', () => {
  const scriptPath = path.resolve('scripts/verify-all.mjs');
  const scriptUrl = pathToFileURL(scriptPath).href;
  assert.equal(isMainModule(scriptUrl, scriptPath), true);
  assert.equal(isMainModule('file:///other/script.mjs', scriptPath), false);
  assert.equal(isMainModule(scriptUrl, undefined), false);
});

test('resolveConcurrency applies a hard cap', () => {
  assert.equal(resolveConcurrency({ concurrency: 100 }), 8);
  assert.equal(resolveConcurrency({ concurrency: 0 }), 1);
  assert.equal(resolveConcurrency({ concurrency: 3 }), 3);
});

test('runJob validates argv and captures child output', async () => {
  const invalid = await runJob({});
  assert.equal(invalid.code, 1);
  assert.match(invalid.tail, /argv is required/);

  const result = await runJob({
    argv: [process.execPath, '-e', 'process.stdout.write("child-output")'],
    cwd: process.cwd(),
    timeoutMs: 5_000,
  });
  assert.equal(result.code, 0);
  assert.match(result.tail, /child-output/);
});

function makeSequentialFailureProbe() {
  const calls = [];
  const jobs = ['a', 'b', 'c'].map((name) => ({ name }));
  const run = async (job) => {
    calls.push(job.name);
    return { job, code: job.name === 'b' ? 1 : 0, ms: 1, tail: '' };
  };
  return { calls, jobs, run };
}

test('runSequential fail-fast stops after the first failure', async () => {
  const { calls, jobs, run } = makeSequentialFailureProbe();
  const result = await runSequential(jobs, { run });
  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(result.failed, 1);
  assert.equal(result.results.length, 2);
});

test('runSequential keep-going executes every job', async () => {
  const { calls, jobs, run } = makeSequentialFailureProbe();
  const result = await runSequential(jobs, { keepGoing: true, run });
  assert.deepEqual(calls, ['a', 'b', 'c']);
  assert.equal(result.failed, 1);
});

test('runParallel honors the concurrency limit', async () => {
  let active = 0;
  let maxActive = 0;
  const jobs = Array.from({ length: 6 }, (_, index) => ({
    name: `job-${index}`,
  }));
  const run = async (job) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    return { job, code: 0, ms: 5, tail: '' };
  };
  await runParallel(jobs, { concurrency: 2, run });
  assert.equal(maxActive, 2);
});

test('formatJobLabel includes scope and name', () => {
  assert.equal(
    formatJobLabel({
      name: 'prettier',
      scope: 'apps/job-tracker',
      fileCount: 12,
    }),
    'apps/job-tracker | prettier (12 files)',
  );
  assert.equal(
    formatJobLabel({ name: 'types', scope: 'repo-wide' }),
    'repo-wide | types',
  );
});

test('runPlan starts dependents as soon as prerequisites finish', async () => {
  const active = new Set();
  const started = [];
  let lintFinished = false;
  const jobs = [
    { id: 'build', name: 'build' },
    { id: 'lint', name: 'lint' },
    { id: 'bundle', name: 'bundle', dependsOn: ['build'] },
  ];
  const run = async (job) => {
    started.push(job.id);
    active.add(job.id);
    const delay = job.id === 'lint' ? 40 : 10;
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (job.id === 'bundle') {
      assert.ok(!active.has('build'));
      assert.equal(lintFinished, false);
    }
    if (job.id === 'lint') lintFinished = true;
    active.delete(job.id);
    return { job, code: 0, ms: delay, tail: '' };
  };
  const result = await runPlan(jobs, { parallel: true, run });
  assert.equal(result.failed, 0);
  assert.ok(started.includes('bundle'));
});

test('runPlan skips failed dependents but continues independent work', async () => {
  const calls = [];
  const jobs = [
    { id: 'prerequisite', name: 'prepare' },
    { id: 'unrelated', name: 'docs' },
    {
      id: 'blocked',
      name: 'package',
      dependsOn: ['prerequisite'],
    },
  ];
  const run = async (job) => {
    calls.push(job.id);
    return {
      job,
      code: job.id === 'prerequisite' ? 1 : 0,
      ms: 1,
      tail: '',
    };
  };
  const result = await runPlan(jobs, {
    parallel: true,
    keepGoing: true,
    run,
  });
  assert.deepEqual(calls, ['prerequisite', 'unrelated']);
  assert.equal(result.failed, 2);
  assert.match(result.results[2].tail, /prerequisite.*prerequisite/);
});

test('runPlan rejects missing prerequisites and cycles before execution', async () => {
  await assert.rejects(runPlan([{ id: '', name: 'task' }]), /non-empty id/);
  await assert.rejects(
    runPlan([
      { id: 'duplicate', name: 'first' },
      { id: 'duplicate', name: 'second' },
    ]),
    /Duplicate planned job id/,
  );
  await assert.rejects(
    runPlan([{ id: 'task', name: 'task', dependsOn: ['missing'] }]),
    /Unknown prerequisite/,
  );
  await assert.rejects(
    runPlan([
      { id: 'first', name: 'first', dependsOn: ['second'] },
      { id: 'second', name: 'second', dependsOn: ['first'] },
    ]),
    /prerequisite cycle/,
  );
});

test('runPlan attaches the job when a runner omits it', async () => {
  const job = { id: 'task', name: 'task' };
  const result = await runPlan([job], {
    run: async () => ({ code: 0, ms: 1, tail: '' }),
  });
  assert.equal(result.results[0].job, job);
});
