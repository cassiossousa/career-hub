#!/usr/bin/env node

import { runPlan } from '../orchestrators/script-orchestrator.mjs';
import { SCRIPT_PLANS } from '../orchestrators/script-plan-definitions.mjs';
import { isMainModule, runJob } from './script-runner.mjs';

export { SCRIPT_PLANS };

const ACCEPTED_FLAGS = new Set(['--parallel', '--keep-going', '--runInBand']);

export async function runScriptPlan(
  name,
  { keepGoing = false, parallel = false, run = runJob, onStart, onDone } = {},
) {
  const jobs = SCRIPT_PLANS[name];
  if (!jobs) throw new Error(`Unknown script plan: ${name}`);
  return runPlan(jobs, {
    keepGoing,
    parallel,
    run: run ?? runJob,
    onStart,
    onDone,
  });
}

export function parsePlanArgs(argv) {
  const [name, ...flags] = argv;
  const unknown = flags.filter((flag) => !ACCEPTED_FLAGS.has(flag));
  if (!name || !SCRIPT_PLANS[name]) {
    return { error: `unknown script plan "${name ?? ''}"` };
  }
  if (unknown.length > 0) {
    return { error: `unknown argument(s): ${unknown.join(', ')}` };
  }
  return {
    name,
    parallel: flags.includes('--parallel'),
    keepGoing: flags.includes('--keep-going'),
  };
}

async function main() {
  const parsed = parsePlanArgs(process.argv.slice(2));
  if (parsed.error) {
    console.error(`run-script-plan: ${parsed.error}`);
    process.exitCode = 2;
    return;
  }
  const { results, failed } = await runScriptPlan(parsed.name, {
    keepGoing: parsed.keepGoing,
    parallel: parsed.parallel,
    onStart: (job) => console.log(`> ${job.scope} | ${job.name}`),
    onDone: reportJob,
  });
  if (failed > 0 || results.length === 0) process.exitCode = 1;
}

export function reportJob(result) {
  const state = result.code === 0 ? 'ok  ' : 'FAIL';
  console.log(
    `${state} ${result.job.scope} | ${result.job.name} (${result.ms}ms)`,
  );
  if (result.code !== 0 && result.tail.trim()) {
    console.error(result.tail.trim().split('\n').slice(-15).join('\n'));
  }
}

if (isMainModule(import.meta.url)) await main();
