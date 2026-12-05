#!/usr/bin/env node

import { runPlan } from '../orchestrators/script-orchestrator.mjs';
import { SCRIPT_PLANS } from '../orchestrators/script-plan-definitions.mjs';
import { prioritizeJobs } from '../orchestrators/script-plan-scheduler.mjs';
import { createLogger } from './logger.mjs';
import { isMainModule, runJob } from './script-runner.mjs';

const log = createLogger('run-script-plan');

export { SCRIPT_PLANS };

const ACCEPTED_FLAGS = new Set([
  '--parallel',
  '--keep-going',
  '--runInBand',
  '--prioritize',
]);

function buildPlanConfig(options) {
  const {
    keepGoing = false,
    parallel = false,
    run = runJob,
    onStart,
    onDone,
  } = options;
  return {
    keepGoing,
    parallel,
    run: run ?? runJob,
    onStart,
    onDone,
  };
}

export async function runScriptPlan(name, options = {}) {
  const jobs = SCRIPT_PLANS[name];
  if (!jobs) throw new Error(`Unknown script plan: ${name}`);
  const { prioritized = [], ...config } = options;
  const prioritizedJobs = prioritizeJobs(jobs, prioritized);
  return runPlan(prioritizedJobs, buildPlanConfig(config));
}

function parsePrioritizeFlag(flags) {
  const index = flags.indexOf('--prioritize');
  if (index === -1) return { prioritized: [], flags };
  const value = flags[index + 1];
  if (!value || value.startsWith('--')) {
    return {
      error: '--prioritize requires a comma-separated list of job ids or names',
    };
  }
  const prioritized = value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const remaining = flags.filter((_, i) => i !== index && i !== index + 1);
  return { prioritized, flags: remaining };
}

export function parsePlanArgs(argv) {
  const [name, ...flags] = argv;
  const {
    prioritized,
    flags: remainingFlags,
    error,
  } = parsePrioritizeFlag(flags);
  if (error) return { error };
  const unknown = remainingFlags.filter((flag) => !ACCEPTED_FLAGS.has(flag));
  if (!name || !SCRIPT_PLANS[name]) {
    return { error: `unknown script plan "${name ?? ''}"` };
  }
  if (unknown.length > 0) {
    return { error: `unknown argument(s): ${unknown.join(', ')}` };
  }
  return {
    name,
    parallel: remainingFlags.includes('--parallel'),
    keepGoing: remainingFlags.includes('--keep-going'),
    prioritized,
  };
}

async function main() {
  const parsed = parsePlanArgs(process.argv.slice(2));
  if (parsed.error) {
    log.error(`run-script-plan: ${parsed.error}`);
    process.exitCode = 2;
    return;
  }
  log.info(`Running script plan: ${parsed.name}`);
  if (parsed.prioritized.length > 0) {
    log.info(`Prioritized jobs: ${parsed.prioritized.join(', ')}`);
  }
  const { results, failed, failedJobs, notExecutedJobs } = await runScriptPlan(
    parsed.name,
    {
      keepGoing: parsed.keepGoing,
      parallel: parsed.parallel,
      prioritized: parsed.prioritized,
      onStart: (job) => log.jobStart(job.name, job.scope),
      onDone: reportJob,
    },
  );
  reportPlanResult(results, failed, failedJobs, notExecutedJobs);
}

export function reportPlanResult(results, failed, failedJobs, notExecutedJobs) {
  const tail = buildNotExecutedTail(notExecutedJobs);
  const tag = log.statusTag(failed > 0 ? 1 : 0, tail);
  if (failed > 0 || results.length === 0) {
    reportFailure(failed, failedJobs, notExecutedJobs, tag);
  } else {
    log.info(`Script plan completed: ${results.length} job(s) ${tag}`);
  }
}

export function buildNotExecutedTail(notExecutedJobs) {
  return notExecutedJobs.length > 0
    ? 'not run because prerequisite(s) failed'
    : '';
}

export function reportFailure(failed, failedJobs, notExecutedJobs, tag) {
  log.error(`Script plan failed: ${failed} job(s) failed ${tag}`);
  if (failedJobs.length > 0) {
    log.error(`Failed jobs: ${failedJobs.join(', ')}`);
  }
  if (notExecutedJobs.length > 0) {
    log.error(`Not executed: ${notExecutedJobs.join(', ')}`);
  }
  process.exitCode = 1;
}

export function reportJob(result) {
  log.jobEnd(result.job.name, result.job.scope, {
    code: result.code,
    ms: result.ms,
    tail: result.tail,
  });
  if (result.code !== 0 && result.tail.trim()) {
    log.error(result.tail.trim().split('\n').slice(-15).join('\n'));
  }
  if (result.tail?.includes('not run because')) {
    log.error(result.tail.trim());
  }
}

if (isMainModule(import.meta.url)) await main();
