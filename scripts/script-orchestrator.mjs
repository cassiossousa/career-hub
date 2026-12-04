#!/usr/bin/env node

import { spawn } from 'node:child_process';
import os from 'node:os';

export const HARD_CONCURRENT_LIMIT = 8;
export const DEFAULT_JOB_TIMEOUT_MS = 120_000;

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

export function formatJobLabel(job) {
  const scope = job.scope ?? 'repo-wide';
  const count =
    typeof job.fileCount === 'number'
      ? ` (${job.fileCount} file${job.fileCount === 1 ? '' : 's'})`
      : '';
  return `${scope} | ${job.name}${count}`;
}

export function formatJobResult(result) {
  const status = result.code === 0 ? 'ok  ' : 'FAIL';
  return `${status} ${formatJobLabel(result.job)} (${result.ms}ms)`;
}

export function runJob(job) {
  return new Promise((resolve) => {
    const start = performance.now();
    if (!Array.isArray(job.argv) || job.argv.length === 0) {
      resolve({
        job,
        code: 1,
        ms: 0,
        tail: 'invalid job: argv is required',
      });
      return;
    }
    const child = spawn(job.argv[0], job.argv.slice(1), {
      cwd: job.cwd,
      windowsHide: true,
    });
    let tail = '';
    const capture = (chunk) => {
      tail = (tail + chunk).slice(-8000);
      if (job.streamOutput) process.stdout.write(chunk);
    };
    child.stdout?.on('data', capture);
    child.stderr?.on('data', capture);
    const timeout = setTimeout(
      () => child.kill(),
      job.timeoutMs ?? DEFAULT_JOB_TIMEOUT_MS,
    );
    const done = (code) => {
      clearTimeout(timeout);
      resolve({
        job,
        code: code ?? 1,
        ms: Math.round(performance.now() - start),
        tail,
      });
    };
    child.on('error', () => done(1));
    child.on('close', done);
  });
}

export async function runSequential(
  jobs,
  { keepGoing = false, run = runJob, onStart, onDone } = {},
) {
  const results = [];
  for (let index = 0; index < jobs.length; index++) {
    const job = jobs[index];
    onStart?.(job, index, jobs.length);
    const result = await run(job);
    onDone?.(result, index, jobs.length);
    results.push(result);
    if (result.code !== 0 && !keepGoing) break;
  }
  return {
    results,
    failed: results.filter((result) => result.code !== 0).length,
  };
}

export async function runParallel(
  jobs,
  { concurrency, keepGoing = true, run = runJob, onStart, onDone } = {},
) {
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
  return {
    results: completed,
    failed: completed.filter((result) => result.code !== 0).length,
  };
}
