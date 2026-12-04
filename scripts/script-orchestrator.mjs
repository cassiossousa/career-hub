#!/usr/bin/env node

import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const HARD_CONCURRENT_LIMIT = 8;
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
      shell: job.shell ?? false,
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

function validatePlan(jobs) {
  const indexes = new Map();
  for (const [index, job] of jobs.entries()) {
    if (typeof job.id !== 'string' || job.id.length === 0) {
      throw new Error('Every planned job requires a non-empty id');
    }
    if (indexes.has(job.id))
      throw new Error(`Duplicate planned job id: ${job.id}`);
    indexes.set(job.id, index);
  }
  for (const job of jobs) {
    for (const dependency of job.dependsOn ?? []) {
      if (!indexes.has(dependency)) {
        throw new Error(`Unknown prerequisite "${dependency}" for "${job.id}"`);
      }
    }
  }

  const resolved = new Set();
  while (resolved.size < jobs.length) {
    const ready = jobs.filter(
      (job) =>
        !resolved.has(job.id) &&
        (job.dependsOn ?? []).every((dependency) => resolved.has(dependency)),
    );
    if (ready.length === 0) {
      throw new Error('Script plan contains a prerequisite cycle');
    }
    for (const job of ready) resolved.add(job.id);
  }
  return indexes;
}

export async function runPlan(
  jobs,
  {
    parallel = false,
    keepGoing = false,
    concurrency,
    run = runJob,
    onStart,
    onDone,
  } = {},
) {
  const indexes = validatePlan(jobs);
  const resultsById = new Map();
  const pending = new Set(jobs.map((job) => job.id));
  const active = new Map();
  const limit = parallel ? resolveConcurrency({ concurrency }) : 1;
  let stopLaunching = false;
  while (pending.size > 0 || active.size > 0) {
    for (const job of jobs) {
      if (!pending.has(job.id)) continue;
      const dependencies = job.dependsOn ?? [];
      if (!dependencies.every((dependency) => resultsById.has(dependency))) {
        continue;
      }
      const failedDependencies = dependencies.filter(
        (dependency) => resultsById.get(dependency).code !== 0,
      );
      if (failedDependencies.length === 0) continue;
      const result = {
        job,
        code: 1,
        ms: 0,
        tail: `not run because prerequisite(s) failed: ${failedDependencies.join(', ')}`,
      };
      resultsById.set(job.id, result);
      pending.delete(job.id);
      onDone?.(result, indexes.get(job.id), jobs.length);
    }

    while (active.size < limit) {
      if (stopLaunching) break;
      const ready = jobs.find(
        (job) =>
          pending.has(job.id) &&
          (job.dependsOn ?? []).every((dependency) =>
            resultsById.has(dependency),
          ),
      );
      if (!ready) break;
      pending.delete(ready.id);
      onStart?.(ready, indexes.get(ready.id), jobs.length);
      const task = run(ready).then((result) => ({ job: ready, result }));
      active.set(ready.id, task);
    }

    if (active.size === 0) break;
    const settled = await Promise.race(active.values());
    active.delete(settled.job.id);
    const result = settled.result.job
      ? settled.result
      : { ...settled.result, job: settled.job };
    resultsById.set(settled.job.id, result);
    onDone?.(result, indexes.get(settled.job.id), jobs.length);
    if (result.code !== 0 && !keepGoing) stopLaunching = true;
  }
  const results = jobs
    .map((job) => resultsById.get(job.id))
    .filter((result) => result !== undefined);
  return {
    results,
    failed: results.filter((result) => result.code !== 0).length,
  };
}
