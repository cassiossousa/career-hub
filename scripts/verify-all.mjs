#!/usr/bin/env node

import { createLogger } from './logger.mjs';
import { isMainModule } from './script-runner.mjs';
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

const log = createLogger('verify-all');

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

function removeOption(rest, option, count = 1) {
  const index = rest.indexOf(option);
  return index === -1 ? [] : rest.splice(index, count);
}

function argumentError(rest, suite) {
  if (rest.length > 0) {
    return `unknown argument(s): ${rest.join(', ')}`;
  }
  if (!(suite in VERIFY_SUITES)) {
    return `unknown suite "${suite}" (expected: ${Object.keys(VERIFY_SUITES).join(', ')})`;
  }
  return null;
}

export function parseArgs(argv) {
  const keepGoing = argv.includes('--keep-going');
  const parallel = argv.includes('--parallel');
  const rest = [...argv];
  const suiteOption = removeOption(rest, '--suite', 2);
  const suite = suiteOption.length === 0 ? 'all' : (suiteOption[1] ?? '');
  for (const flag of ['--keep-going', '--parallel']) {
    removeOption(rest, flag);
  }
  const error = argumentError(rest, suite);
  if (error !== null) return { error };
  return parallel ? { keepGoing, parallel, suite } : { keepGoing, suite };
}

function isFailure(result) {
  return result.code !== 0;
}

function countFailed(results) {
  return results.filter(isFailure).length;
}

function formatStepLine(result) {
  const isSkipped = result.tail?.includes('not run because');
  const status = stepStatus(result, isSkipped);
  const lines = [
    `${status} ${stepLabel(result.step ?? result.job)} (${result.ms}ms)`,
  ];
  appendFailureTail(lines, result, isSkipped);
  appendSkipTail(lines, result, isSkipped);
  return lines;
}

function stepStatus(result, isSkipped) {
  if (isSkipped) return 'NOT RUN';
  return isFailure(result) ? 'FAIL' : 'ok  ';
}

function appendFailureTail(lines, result, isSkipped) {
  if (!isFailure(result) || isSkipped) return;
  const tail = result.tail.trim().split('\n').slice(-15).join('\n');
  if (tail) lines.push(tail);
}

function appendSkipTail(lines, result, isSkipped) {
  if (!isSkipped) return;
  lines.push(result.tail.trim());
}

export function formatSummary(
  results,
  { keepGoing = false, total, failedJobs = [], notExecutedJobs = [] } = {},
) {
  const failed = countFailed(results);
  if (failed === 0) return successSummary(results, keepGoing);
  const skipped = computeSkipped(results, total, keepGoing);
  return failureSummary(failed, skipped, failedJobs, notExecutedJobs);
}

function computeSkipped(results, total, keepGoing) {
  if (keepGoing) return 0;
  return Math.max(0, (total ?? results.length) - results.length);
}

function successSummary(results, keepGoing) {
  return keepGoing
    ? `all ${results.length} step(s) passed`
    : 'verify-all passed';
}

function failureSummary(failed, skipped, failedJobs, notExecutedJobs) {
  const lines = [
    `${failed} step(s) failed${skipped > 0 ? ` (${skipped} step(s) not run)` : ''}`,
  ];
  if (failedJobs.length > 0) {
    lines.push(`Failed steps: ${failedJobs.join(', ')}`);
  }
  if (notExecutedJobs.length > 0) {
    lines.push(`Not executed: ${notExecutedJobs.join(', ')}`);
  }
  return lines.join('\n');
}

export function formatReport(results, options = {}) {
  const { keepGoing = false, total = results.length } = options;
  const lines = results.flatMap(formatStepLine);
  const summary = formatSummary(results, { keepGoing, total, ...options });
  lines.push(...summary.split('\n'));
  return lines.join('\n');
}

export function liveProgress() {
  return {
    onStart: (step, index, total) => {
      log.step(index + 1, total, stepLabel(step));
    },
    onDone: (result) => {
      const lines = formatStepLine(result);
      if (isFailure(result)) {
        log.error(lines[0]);
        if (lines.length > 1) log.error(lines.slice(1).join('\n'));
      } else if (result.tail?.includes('not run because')) {
        log.info(lines[0]);
        if (lines.length > 1) log.error(lines.slice(1).join('\n'));
      } else {
        log.info(lines[0]);
      }
    },
  };
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    log.error(`verify-all: ${parsed.error}`);
    log.error(
      `usage: node scripts/verify-all.mjs [--suite ${Object.keys(VERIFY_SUITES).join('|')}] [--keep-going] [--parallel]`,
    );
    process.exitCode = 2;
    return;
  }
  const steps = VERIFY_SUITES[parsed.suite];
  log.info(`Running suite: ${parsed.suite} (${steps.length} steps)`);
  const { results, failed, failedJobs, notExecutedJobs } = await runSteps(
    steps,
    {
      keepGoing: parsed.keepGoing,
      parallel: parsed.parallel,
      ...liveProgress(),
    },
  );
  const hasNotExecuted = notExecutedJobs.length > 0;
  const tail = hasNotExecuted ? 'not run because prerequisite(s) failed' : '';
  const tag = log.statusTag(failed > 0 ? 1 : 0, tail);
  const summary = formatSummary(results, {
    keepGoing: parsed.keepGoing,
    total: steps.length,
    failedJobs,
    notExecutedJobs,
  });
  if (failed > 0) {
    log.error(`${summary} ${tag}`);
    process.exitCode = 1;
  } else {
    log.info(`${summary} ${tag}`);
  }
}

if (isMainModule(import.meta.url)) await main();
