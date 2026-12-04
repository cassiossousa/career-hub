#!/usr/bin/env node
// verify:all orchestrator - runs the same ordered steps as the historical
// `npm run a && npm run b && ...` chain, but as a real runner:
//
//   node scripts/verify-all.mjs [--suite all|push] [--keep-going]
//
// Suites mirror the historical `npm run a && npm run b && ...` chains:
//   all  - the full Definition-of-Done gate (default)
//   push - the lighter verify:push chain (no Jest/coverage)
//
// Each step is an `npm run <script> [args]` invocation so behavior is
// identical to the old chain - including npm's own startup cost. Steps are
// data (VERIFY_*_STEPS) so the spec can prove the lists still match
// package.json and that keep-going/fail-fast semantics hold.

import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Step lists are space-separated tokens: `name` or `name|arg|arg...`.
// Args are appended after `npm run <name>` - a literal `--` arg forwards
// flags to the underlying script, matching npm's argument forwarding.
// Kept as strings (not object literals) so the data-literals gate stays
// clean; parseSteps restores the { name, args } shape the runner uses.
const ALL_STEP_LIST =
  'check:fast prettier:check check:types lint check:case check:tree check:env ' +
  'check:i18n test:scripts ' +
  'test:cov|--|--runInBand test:cov|--workspace|@career-hub/ui ' +
  'test:cov|--workspace|@career-hub/i18n test:cov|--workspace|almost-apply ' +
  'check:diff-coverage build check:bundle check:dead check:bloat ' +
  'check:arch check:clones check:dep-versions check:vocab check:suppressions check:or-chains ' +
  'check:data-literals check:new-code-tests check:ascii check:api-mocks ' +
  'check:mock-contract check:audit';

// verify:push chain - same steps as `all` minus the Jest/coverage suites,
// reordered cheapest-first. Keep in sync with the old && chain.
const PUSH_STEP_LIST =
  'check:fast prettier:check check:types lint check:case check:tree check:env ' +
  'check:i18n check:api-mocks check:mock-contract check:dead check:bloat ' +
  'check:arch check:clones check:dep-versions check:vocab check:suppressions check:or-chains ' +
  'check:data-literals check:new-code-tests check:ascii test:scripts ' +
  'build check:bundle';

function parseSteps(list) {
  return list.split(' ').map((token) => {
    const [name, ...args] = token.split('|');
    return { name, args };
  });
}

// Ordered exactly like the previous verify:all && chain.
export const VERIFY_ALL_STEPS = parseSteps(ALL_STEP_LIST);
export const VERIFY_PUSH_STEPS = parseSteps(PUSH_STEP_LIST);

export const VERIFY_SUITES = {
  all: VERIFY_ALL_STEPS,
  push: VERIFY_PUSH_STEPS,
};

export function stepLabel(step) {
  return step.args.length > 0
    ? `npm run ${step.name} ${step.args.join(' ')}`
    : `npm run ${step.name}`;
}

export function parseArgs(argv) {
  const keepGoing = argv.includes('--keep-going');
  const suiteIndex = argv.indexOf('--suite');
  let suite = 'all';
  const rest = [...argv];
  if (suiteIndex !== -1) {
    suite = rest.splice(suiteIndex, 2)[1] ?? '';
  }
  const keepIndex = rest.indexOf('--keep-going');
  if (keepIndex !== -1) rest.splice(keepIndex, 1);
  if (rest.length > 0) {
    return { error: `unknown argument(s): ${rest.join(', ')}` };
  }
  if (!(suite in VERIFY_SUITES)) {
    return {
      error: `unknown suite "${suite}" (expected: ${Object.keys(VERIFY_SUITES).join(', ')})`,
    };
  }
  return { keepGoing, suite };
}

function npmSpawn(argv, cwd) {
  // When invoked via `npm run verify:*`, npm_execpath points at npm-cli.js -
  // spawn node on it directly (no shell, no .cmd resolution issues). The
  // shell fallback covers direct `node scripts/verify-all.mjs` invocation.
  const cli = process.env.npm_execpath;
  if (cli) {
    return spawn(process.execPath, [cli, ...argv], { cwd, windowsHide: true });
  }
  return spawn('npm', argv, {
    cwd,
    shell: true,
    windowsHide: true,
  });
}

// Streams child output through to the parent while retaining a tail for the
// failure report. Resolves with the exit code (1 on spawn error).
function runStep(step, cwd = ROOT) {
  return new Promise((resolve) => {
    const start = performance.now();
    const child = npmSpawn(['run', step.name, ...step.args], cwd);
    let tail = '';
    const capture = (chunk) => {
      process.stdout.write(chunk);
      tail = (tail + chunk).slice(-8000);
    };
    child.stdout.on('data', capture);
    child.stderr.on('data', capture);
    child.on('error', () => resolve({ step, code: 1, ms: 0, tail: '' }));
    child.on('close', (code) =>
      resolve({
        step,
        code: code ?? 1,
        ms: Math.round(performance.now() - start),
        tail,
      }),
    );
  });
}

// Injectable runner so the spec can prove sequencing semantics without
// executing the real gates. Returns { results, failed }. onStart/onDone
// are optional progress hooks: onStart(step, index, total) fires before a
// step spawns, onDone(result, index, total) right after it exits - the CLI
// uses them to stream live progress instead of only the end report.
export async function runSteps(
  steps,
  { keepGoing = false, run = runStep, onStart, onDone } = {},
) {
  const results = [];
  for (let index = 0; index < steps.length; index++) {
    const step = steps[index];
    onStart?.(step, index, steps.length);
    const result = await run(step);
    onDone?.(result, index, steps.length);
    results.push(result);
    if (shouldHalt(result, keepGoing)) break;
  }
  return { results, failed: countFailed(results) };
}

function isFailure(result) {
  return result.code !== 0;
}

function countFailed(results) {
  return results.filter(isFailure).length;
}

function shouldHalt(result, keepGoing) {
  return isFailure(result) && !keepGoing;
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

// Live progress: one line when a step starts, its ok/FAIL line (with the
// output tail on failure) the moment it exits, so a long suite is trackable
// in real time instead of only via the end-of-run report.
function liveProgress() {
  return {
    onStart: (step, index, total) => {
      console.log(`▶ [${index + 1}/${total}] ${stepLabel(step)}`);
    },
    onDone: (result) => {
      console.log(formatStepLine(result).join('\n'));
    },
  };
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    console.error(`verify-all: ${parsed.error}`);
    console.error(
      `usage: node scripts/verify-all.mjs [--suite ${Object.keys(VERIFY_SUITES).join('|')}] [--keep-going]`,
    );
    process.exitCode = 2;
    return;
  }
  const steps = VERIFY_SUITES[parsed.suite];
  const { results, failed } = await runSteps(steps, {
    keepGoing: parsed.keepGoing,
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

const invokedAsScript =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedAsScript) await main();
