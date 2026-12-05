import os from 'node:os';
import { runPlan as schedulePlan } from './script-plan-scheduler.mjs';

const HARD_CONCURRENT_LIMIT = 8;
export const DEFAULT_JOB_TIMEOUT_MS = 120_000;
export const LONG_RUNNING_JOB_TIMEOUT_MS = 600_000;

export function resolveConcurrency(options = {}) {
  if (Number.isInteger(options.concurrency)) {
    return Math.min(HARD_CONCURRENT_LIMIT, Math.max(1, options.concurrency));
  }
  const available =
    typeof os.availableParallelism === 'function'
      ? os.availableParallelism()
      : os.cpus().length;
  return Math.min(HARD_CONCURRENT_LIMIT, Math.max(1, available));
}

function requireRunner(run) {
  if (typeof run !== 'function') {
    throw new TypeError('An execution callback is required');
  }
}

async function executeSequentialJob(job, index, total, options) {
  const { run, onStart, onDone } = options;
  onStart?.(job, index, total);
  const result = await run(job);
  onDone?.(result, index, total);
  return result;
}

function shouldStop(result, keepGoing) {
  return result.code !== 0 && !keepGoing;
}

export async function runSequential(
  jobs,
  { keepGoing = false, run, onStart, onDone } = {},
) {
  requireRunner(run);
  const results = [];
  const options = { run, onStart, onDone };
  for (const [index, job] of jobs.entries()) {
    const result = await executeSequentialJob(job, index, jobs.length, options);
    results.push(result);
    if (shouldStop(result, keepGoing)) break;
  }
  const failed = results.filter((result) => result.code !== 0);
  const notExecuted = results.filter((result) =>
    result.tail?.includes('not run because'),
  );
  return {
    results,
    failed: failed.length,
    notExecuted: notExecuted.length,
    failedJobs: failed.map((r) => r.job?.id ?? r.step?.id ?? 'unknown'),
    notExecutedJobs: notExecuted.map(
      (r) => r.job?.id ?? r.step?.id ?? 'unknown',
    ),
  };
}

export async function runParallel(
  jobs,
  { concurrency, keepGoing = true, run, onStart, onDone } = {},
) {
  requireRunner(run);
  const limit = resolveConcurrency({ concurrency });
  const results = Array.from({ length: jobs.length }, () => undefined);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, jobs.length) },
    async () => {
      while (next < jobs.length) {
        const index = next;
        next += 1;
        const job = jobs[index];
        onStart?.(job, index, jobs.length);
        const result = await run(job);
        results[index] = result;
        onDone?.(result, index, jobs.length);
        if (result.code !== 0 && !keepGoing) return;
      }
    },
  );
  await Promise.all(workers);
  const completed = results.filter((result) => result !== undefined);
  const failed = completed.filter((result) => result.code !== 0);
  const notExecuted = completed.filter((result) =>
    result.tail?.includes('not run because'),
  );
  return {
    results: completed,
    failed: failed.length,
    notExecuted: notExecuted.length,
    failedJobs: failed.map((r) => r.job?.id ?? r.step?.id ?? 'unknown'),
    notExecutedJobs: notExecuted.map(
      (r) => r.job?.id ?? r.step?.id ?? 'unknown',
    ),
  };
}

export function runPlan(jobs, options = {}) {
  requireRunner(options.run);
  return schedulePlan(jobs, {
    ...options,
    resolveConcurrency,
  });
}
