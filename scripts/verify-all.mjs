#!/usr/bin/env node

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prioritizeJobs } from '../orchestrators/script-plan-scheduler.mjs';
import { createLogger } from './logger.mjs';
import { isMainModule } from './script-runner.mjs';
import {
  formatReport,
  formatSummary,
  liveProgress,
} from './verify-all-formatting.mjs';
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
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAILED_LOG = path.join(ROOT, '.verify-all-failed.log');

export {
  formatReport,
  formatSummary,
  forwardedScriptFlags,
  liveProgress,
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

function parsePrioritizeArgs(rest) {
  const prioritizeIndex = rest.indexOf('--prioritize');
  if (prioritizeIndex === -1) return { prioritized: [] };
  const prioritized = rest.splice(prioritizeIndex + 1, 1)[0];
  rest.splice(prioritizeIndex, 1);
  if (!prioritized) {
    return {
      error: '--prioritize requires a comma-separated list of step names',
    };
  }
  return {
    prioritized: prioritized
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

function extractFailedSteps(logPath) {
  if (!existsSync(logPath)) return [];
  const content = readFileSync(logPath, 'utf8');
  const failedSteps = [];
  const lines = content.split('\n');
  for (const line of lines) {
    // Match lines like: ERROR [verify-all] FAIL npm run <step-name>
    const match = line.match(/FAIL npm run ([^\s(]+)/);
    if (match) {
      failedSteps.push(match[1]);
    }
  }
  return [...new Set(failedSteps)]; // Remove duplicates
}

function captureConsoleOutput() {
  const lines = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (...args) => {
    lines.push(args.join(' '));
    originalLog.apply(console, args);
  };
  console.error = (...args) => {
    lines.push(args.join(' '));
    originalError.apply(console, args);
  };
  return {
    lines,
    restore: () => {
      console.log = originalLog;
      console.error = originalError;
    },
  };
}

function handleRunResult({
  results,
  failed,
  failedJobs,
  notExecutedJobs,
  steps,
  parsed,
  outputLines,
}) {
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
    writeFileSync(FAILED_LOG, outputLines.join('\n'));
  } else {
    log.info(`${summary} ${tag}`);
    if (existsSync(FAILED_LOG)) {
      writeFileSync(FAILED_LOG, '');
    }
  }
}

function getPrioritizedSteps(parsed) {
  let prioritized = parsed.prioritized;
  if (prioritized.length === 0) {
    prioritized = extractFailedSteps(FAILED_LOG);
    if (prioritized.length > 0) {
      log.info(
        `Auto-detected failed steps from ${FAILED_LOG}: ${prioritized.join(', ')}`,
      );
    }
  }
  return prioritized;
}

function parseBasicFlags(argv) {
  const keepGoing = argv.includes('--keep-going');
  const parallel = argv.includes('--parallel');
  const rest = [...argv];
  const suiteOption = removeOption(rest, '--suite', 2);
  const suite = suiteOption.length === 0 ? 'all' : (suiteOption[1] ?? '');
  for (const flag of ['--keep-going', '--parallel']) {
    removeOption(rest, flag);
  }
  return { keepGoing, parallel, rest, suite };
}

function buildParseResult({ keepGoing, parallel, rest, suite, prioritized }) {
  const error = argumentError(rest, suite);
  if (error !== null) return { error };
  const result = { keepGoing, suite, prioritized };
  if (parallel) result.parallel = true;
  return result;
}

export function parseArgs(argv) {
  const { keepGoing, parallel, rest, suite } = parseBasicFlags(argv);
  const { prioritized, error: prioritizeError } = parsePrioritizeArgs(rest);
  if (prioritizeError) return { error: prioritizeError };
  return buildParseResult({ keepGoing, parallel, rest, suite, prioritized });
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    log.error(`verify-all: ${parsed.error}`);
    log.error(
      `usage: node scripts/verify-all.mjs [--suite ${Object.keys(VERIFY_SUITES).join('|')}] [--keep-going] [--parallel] [--prioritize step1,step2,...]`,
    );
    process.exitCode = 2;
    return;
  }

  const prioritized = getPrioritizedSteps(parsed);
  const steps = prioritizeJobs(VERIFY_SUITES[parsed.suite], prioritized);
  log.info(`Running suite: ${parsed.suite} (${steps.length} steps)`);
  if (prioritized.length > 0) {
    log.info(`Prioritized steps: ${prioritized.join(', ')}`);
  }

  const { lines, restore } = captureConsoleOutput();
  try {
    const { results, failed, failedJobs, notExecutedJobs } = await runSteps(
      steps,
      {
        keepGoing: parsed.keepGoing,
        parallel: parsed.parallel,
        ...liveProgress(),
      },
    );
    handleRunResult({
      results,
      failed,
      failedJobs,
      notExecutedJobs,
      steps,
      parsed,
      outputLines: lines,
    });
  } finally {
    restore();
  }
}

if (isMainModule(import.meta.url)) await main();
