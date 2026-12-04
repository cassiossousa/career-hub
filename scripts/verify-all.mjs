#!/usr/bin/env node

import { isMainModule } from './script-orchestrator.mjs';
import {
  forwardedScriptFlags,
  npmScriptArgs,
  runSteps,
} from './verify-step-runner.mjs';
import {
  stepLabel,
  VERIFY_AGENT_STEPS,
  VERIFY_ALL_STEPS,
  VERIFY_PUSH_STEPS,
  VERIFY_SUITES,
} from './verify-suites.mjs';

export {
  forwardedScriptFlags,
  npmScriptArgs,
  runSteps,
  stepLabel,
  VERIFY_AGENT_STEPS,
  VERIFY_ALL_STEPS,
  VERIFY_PUSH_STEPS,
  VERIFY_SUITES,
};

export function parseArgs(argv) {
  const keepGoing = argv.includes('--keep-going');
  const parallel = argv.includes('--parallel');
  const suiteIndex = argv.indexOf('--suite');
  let suite = 'all';
  const rest = [...argv];
  if (suiteIndex !== -1) suite = rest.splice(suiteIndex, 2)[1] ?? '';
  for (const flag of ['--keep-going', '--parallel']) {
    const index = rest.indexOf(flag);
    if (index !== -1) rest.splice(index, 1);
  }
  if (rest.length > 0) {
    return { error: `unknown argument(s): ${rest.join(', ')}` };
  }
  if (!(suite in VERIFY_SUITES)) {
    return {
      error: `unknown suite "${suite}" (expected: ${Object.keys(VERIFY_SUITES).join(', ')})`,
    };
  }
  return parallel ? { keepGoing, parallel, suite } : { keepGoing, suite };
}

function isFailure(result) {
  return result.code !== 0;
}

function countFailed(results) {
  return results.filter(isFailure).length;
}

function formatStepLine(result) {
  const status = isFailure(result) ? 'FAIL' : 'ok  ';
  const lines = [`${status} ${stepLabel(result.step)} (${result.ms}ms)`];
  if (isFailure(result)) {
    const tail = result.tail.trim().split('\n').slice(-15).join('\n');
    if (tail) lines.push(tail);
  }
  return lines;
}

export function formatSummary(results, { keepGoing = false, total } = {}) {
  const failed = countFailed(results);
  if (failed === 0) {
    return keepGoing
      ? `all ${results.length} step(s) passed`
      : 'verify:all passed';
  }
  const skipped = keepGoing
    ? 0
    : Math.max(0, (total ?? results.length) - results.length);
  const suffix = skipped > 0 ? ` (${skipped} step(s) not run)` : '';
  return `${failed} step(s) failed${suffix}`;
}

export function formatReport(results, options = {}) {
  const { keepGoing = false, total = results.length } = options;
  const lines = results.flatMap(formatStepLine);
  lines.push(formatSummary(results, { keepGoing, total }));
  return lines.join('\n');
}

export function liveProgress() {
  return {
    onStart: (step, index, total) => {
      console.log(`> [${index + 1}/${total}] ${stepLabel(step)}`);
    },
    onDone: (result) => console.log(formatStepLine(result).join('\n')),
  };
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    console.error(`verify-all: ${parsed.error}`);
    console.error(
      `usage: node scripts/verify-all.mjs [--suite ${Object.keys(VERIFY_SUITES).join('|')}] [--keep-going] [--parallel]`,
    );
    process.exitCode = 2;
    return;
  }
  const steps = VERIFY_SUITES[parsed.suite];
  const { results, failed } = await runSteps(steps, {
    keepGoing: parsed.keepGoing,
    parallel: parsed.parallel,
    ...liveProgress(),
  });
  console.log(
    formatSummary(results, {
      keepGoing: parsed.keepGoing,
      total: steps.length,
    }),
  );
  if (failed > 0) process.exitCode = 1;
}

if (isMainModule(import.meta.url)) await main();
