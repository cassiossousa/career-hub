// Tests for scripts/script-orchestrator.mjs - run with
// `node --test scripts/script-orchestrator.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatJobLabel,
  resolveConcurrency,
  runParallel,
  runSequential,
} from './script-orchestrator.mjs';

test('resolveConcurrency applies a hard cap', () => {
  assert.equal(resolveConcurrency({ concurrency: 100 }), 8);
  assert.equal(resolveConcurrency({ concurrency: 0 }), 1);
  assert.equal(resolveConcurrency({ concurrency: 3 }), 3);
});

test('runSequential fail-fast stops after the first failure', async () => {
  const calls = [];
  const jobs = ['a', 'b', 'c'].map((name) => ({ name }));
  const run = async (job) => {
    calls.push(job.name);
    return { job, code: job.name === 'b' ? 1 : 0, ms: 1, tail: '' };
  };
  const result = await runSequential(jobs, { run });
  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(result.failed, 1);
  assert.equal(result.results.length, 2);
});

test('runSequential keep-going executes every job', async () => {
  const calls = [];
  const jobs = ['a', 'b', 'c'].map((name) => ({ name }));
  const run = async (job) => {
    calls.push(job.name);
    return { job, code: job.name === 'b' ? 1 : 0, ms: 1, tail: '' };
  };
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
