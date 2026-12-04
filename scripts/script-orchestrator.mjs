#!/usr/bin/env node

import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPlan as schedulePlan } from './script-plan-scheduler.mjs';

const HARD_CONCURRENT_LIMIT = 8;
export const DEFAULT_JOB_TIMEOUT_MS = 120_000;
export const LONG_RUNNING_JOB_TIMEOUT_MS = 600_000;

export function isMainModule(metaUrl, scriptPath = process.argv[1]) {
  return (
    scriptPath !== undefined &&
    metaUrl === pathToFileURL(path.resolve(scriptPath)).href
  );
}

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

function captureOutput(chunk, job, output) {
  output.tail = (output.tail + chunk).slice(-8000);
  if (job.streamOutput) process.stdout.write(chunk);
}

function runChild(job, resolve) {
  const start = performance.now();
  const child = spawn(job.argv[0], job.argv.slice(1), {
    cwd: job.cwd,
    env: job.env,
    shell: job.shell ?? false,
    windowsHide: true,
  });
  const output = { tail: '' };
  const capture = (chunk) => captureOutput(chunk, job, output);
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
      tail: output.tail,
    });
  };
  child.on('error', () => done(1));
  child.on('close', done);
}

export function runJob(job) {
  if (!Array.isArray(job.argv) || job.argv.length === 0) {
    return Promise.resolve({
      job,
      code: 1,
      ms: 0,
      tail: 'invalid job: argv is required',
    });
  }
  return new Promise((resolve) => {
    runChild(job, resolve);
  });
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
  { keepGoing = false, run = runJob, onStart, onDone } = {},
) {
  const results = [];
  const options = { run, onStart, onDone };
  for (const [index, job] of jobs.entries()) {
    const result = await executeSequentialJob(job, index, jobs.length, options);
    results.push(result);
    if (shouldStop(result, keepGoing)) break;
  }
  return {
    results,
    failed: results.filter((result) => result.code !== 0).length,
  };
}

export async function runPipeline(jobs, options = {}) {
  const result = await runSequential(jobs, { ...options, keepGoing: false });
  if (result.failed === 0) return result;

  const failure = result.results.find((item) => item.code !== 0);
  if (!failure) throw new Error('Pipeline failed without a result.');
  const detail = failure.tail.trim();
  throw new Error(
    `${failure.job.name} failed with exit code ${failure.code}` +
      (detail ? `\n${detail}` : ''),
  );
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

export function runPlan(jobs, options = {}) {
  return schedulePlan(jobs, {
    ...options,
    runJob,
    resolveConcurrency,
  });
}
