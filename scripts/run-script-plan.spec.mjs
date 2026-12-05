// Tests for scripts/run-script-plan.mjs - run with
// `node --test scripts/run-script-plan.spec.mjs`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_JOB_TIMEOUT_MS } from '../orchestrators/script-orchestrator.mjs';
import {
  buildNotExecutedTail,
  parsePlanArgs,
  reportFailure,
  reportJob,
  reportPlanResult,
  runScriptPlan,
  SCRIPT_PLANS,
} from './run-script-plan.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_PLAN = 'build';
const E2E_PLAN = 'test-end-to-end';
const ALMOST_APPLY_E2E = 'e2e almost-apply';
const FAST_CHECK_PLAN = 'check-fast';
const COVERAGE_PLAN = 'test-coverage';
const SCRIPT_TESTS_PLAN = 'test-scripts';
const KEEP_GOING_FLAG = '--keep-going';
const PARALLEL_FLAG = '--parallel';

async function collectPlanJobs(name) {
  const jobs = [];
  await runScriptPlan(name, {
    run: async (job) => {
      jobs.push(job);
      return { job, code: 0, ms: 1, tail: '' };
    },
  });
  return jobs;
}

function runCli(args) {
  return spawnSync(
    process.execPath,
    [path.join(ROOT, 'scripts/run-script-plan.mjs'), ...args],
    { cwd: ROOT, encoding: 'utf8' },
  );
}

test('parallel-capable plans declare identified jobs and dependencies', () => {
  for (const name of [
    FAST_CHECK_PLAN,
    BUILD_PLAN,
    'check-architecture',
    'check-bundle-budget',
    'check-mutation-diff',
    'check-mutation-core',
    'test',
    COVERAGE_PLAN,
    SCRIPT_TESTS_PLAN,
    E2E_PLAN,
  ]) {
    assert.ok(SCRIPT_PLANS[name], `missing plan for ${name}`);
    assert.ok(SCRIPT_PLANS[name].length > 0);
    assert.ok(SCRIPT_PLANS[name].every((job) => job.id));
  }
  const almostApplyE2e = SCRIPT_PLANS[E2E_PLAN].find(
    (job) => job.name === ALMOST_APPLY_E2E,
  );
  assert.deepEqual(almostApplyE2e?.dependsOn, ['apps/almost-apply:build']);
});

test('parsePlanArgs preserves keep-going and parallel as independent flags', () => {
  assert.deepEqual(parsePlanArgs([BUILD_PLAN, KEEP_GOING_FLAG]), {
    name: BUILD_PLAN,
    parallel: false,
    keepGoing: true,
  });
  assert.deepEqual(parsePlanArgs([BUILD_PLAN, PARALLEL_FLAG]), {
    name: BUILD_PLAN,
    parallel: true,
    keepGoing: false,
  });
  assert.deepEqual(
    parsePlanArgs([BUILD_PLAN, KEEP_GOING_FLAG, PARALLEL_FLAG]),
    {
      name: BUILD_PLAN,
      parallel: true,
      keepGoing: true,
    },
  );
  assert.ok(parsePlanArgs([BUILD_PLAN, '--unexpected']).error);
  assert.match(parsePlanArgs([]).error, /unknown script plan/);
});

test('runScriptPlan runs independent jobs in parallel when requested', async () => {
  const events = [];
  const run = async (job) => {
    events.push(`${job.scope}:start`);
    await new Promise((resolve) => setTimeout(resolve, 5));
    events.push(`${job.scope}:done`);
    return { job, code: 0, ms: 5, tail: '' };
  };
  const result = await runScriptPlan(BUILD_PLAN, {
    parallel: true,
    run,
  });
  assert.equal(result.failed, 0);
  assert.ok(events.slice(0, 2).every((event) => event.endsWith(':start')));
});

test('runScriptPlan keeps prerequisites while running independent E2E jobs', async () => {
  const started = [];
  let buildFinished = false;
  const run = async (job) => {
    started.push(job.name);
    if (job.name === 'build') {
      await new Promise((resolve) => setTimeout(resolve, 5));
      buildFinished = true;
    } else if (job.name === ALMOST_APPLY_E2E) {
      assert.equal(buildFinished, true);
    }
    return { job, code: 0, ms: 5, tail: '' };
  };
  await runScriptPlan(E2E_PLAN, { parallel: true, run });
  assert.ok(started.indexOf(ALMOST_APPLY_E2E) > started.indexOf(BUILD_PLAN));
  assert.deepEqual(started.toSorted(), [
    'build',
    ALMOST_APPLY_E2E,
    'e2e job-tracker',
    'e2e portfolio',
  ]);
});

test('coverage plans allow enough time for full parallel workspace suites', async () => {
  const jobs = await collectPlanJobs(COVERAGE_PLAN);
  assert.equal(jobs.length, 2);
  assert.ok(jobs.every((job) => job.timeoutMs > DEFAULT_JOB_TIMEOUT_MS));
});

test('test-scripts runs through the orchestrator with its long timeout', async () => {
  const packageJson = JSON.parse(
    readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
  );
  assert.equal(
    packageJson.scripts[SCRIPT_TESTS_PLAN],
    `node scripts/run-script-plan.mjs ${SCRIPT_TESTS_PLAN}`,
  );
  assert.deepEqual(
    parsePlanArgs([SCRIPT_TESTS_PLAN, KEEP_GOING_FLAG, PARALLEL_FLAG]),
    { name: SCRIPT_TESTS_PLAN, parallel: true, keepGoing: true },
  );

  const jobs = await collectPlanJobs(SCRIPT_TESTS_PLAN);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].scope, 'repo-wide');
  assert.deepEqual(jobs[0].argv, [
    process.execPath,
    path.join(ROOT, 'scripts/run-scripts-coverage.mjs'),
  ]);
  assert.ok(jobs[0].timeoutMs > DEFAULT_JOB_TIMEOUT_MS);
});

test('CLI reports invalid plans and executes the requested fan-out', () => {
  const invalid = runCli(['missing']);
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /unknown script plan/);

  const valid = runCli([FAST_CHECK_PLAN, '--parallel']);
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /ok +repo-wide \| oxlint/);
  assert.match(valid.stdout, /ok +repo-wide \| biome/);
});

test('reportJob writes failed job details to stderr', () => {
  const output = [];
  const errors = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (line) => output.push(line);
  console.error = (line) => errors.push(line);
  try {
    reportJob({
      code: 1,
      job: { scope: 'repo-wide', name: 'check' },
      ms: 3,
      tail: 'failure detail',
    });
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
  assert.match(output.join('\n'), /FAIL repo-wide \| check \(3ms\)/);
  assert.match(errors.join('\n'), /failure detail/);
});

test('buildNotExecutedTail returns reason when jobs were not executed', () => {
  assert.equal(
    buildNotExecutedTail(['job1', 'job2']),
    'not run because prerequisite(s) failed',
  );
  assert.equal(buildNotExecutedTail([]), '');
});

test('reportFailure logs failed and not executed jobs', () => {
  const output = [];
  const errors = [];
  const originalLog = console.log;
  const originalError = console.error;
  const originalExitCode = process.exitCode;
  console.log = (line) => output.push(line);
  console.error = (line) => errors.push(line);
  try {
    reportFailure(2, ['job1', 'job2'], ['job3'], '[FAIL]');
    assert.match(errors.join('\n'), /Script plan failed: 2 job\(s\) failed/);
    assert.match(errors.join('\n'), /Failed jobs: job1, job2/);
    assert.match(errors.join('\n'), /Not executed: job3/);
    assert.equal(process.exitCode, 1);
  } finally {
    console.log = originalLog;
    console.error = originalError;
    process.exitCode = originalExitCode;
  }
});

test('reportPlanResult reports success when all jobs pass', () => {
  const output = [];
  const errors = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (line) => output.push(line);
  console.error = (line) => errors.push(line);
  try {
    reportPlanResult([{ step: { name: 'job1' } }], 0, [], []);
    assert.match(output.join('\n'), /Script plan completed: 1 job\(s\) \[OK\]/);
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
});

test('reportPlanResult reports failure when jobs fail', () => {
  const output = [];
  const errors = [];
  const originalLog = console.log;
  const originalError = console.error;
  const originalExitCode = process.exitCode;
  console.log = (line) => output.push(line);
  console.error = (line) => errors.push(line);
  try {
    reportPlanResult(
      [{ step: { name: 'job1' } }, { step: { name: 'job2' } }],
      1,
      ['job1'],
      ['job2'],
    );
    assert.match(errors.join('\n'), /Script plan failed: 1 job\(s\) failed/);
    assert.equal(process.exitCode, 1);
  } finally {
    console.log = originalLog;
    console.error = originalError;
    process.exitCode = originalExitCode;
  }
});
