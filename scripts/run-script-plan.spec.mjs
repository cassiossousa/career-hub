// Tests for scripts/run-script-plan.mjs - run with `node --test scripts/run-script-plan.spec.mjs`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_JOB_TIMEOUT_MS } from '../orchestrators/script-orchestrator.mjs';
import {
  parsePlanArgs,
  runScriptPlan,
  SCRIPT_PLANS,
} from './run-script-plan.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_PLAN = 'build',
  E2E_PLAN = 'check-e2e',
  ALMOST_APPLY_E2E = 'e2e almost-apply';
const FAST_CHECK_PLAN = 'check-fast',
  COVERAGE_PLAN = 'check-coverage',
  SCRIPT_TESTS_PLAN = 'check-scripts';
const KEEP_GOING_FLAG = '--keep-going',
  PARALLEL_FLAG = '--parallel';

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
    'check-test',
    COVERAGE_PLAN,
    SCRIPT_TESTS_PLAN,
    E2E_PLAN,
    'check-lint',
    'lint-fix',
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
    prioritized: [],
    autoPrioritize: false,
  });
  assert.deepEqual(parsePlanArgs([BUILD_PLAN, PARALLEL_FLAG]), {
    name: BUILD_PLAN,
    parallel: true,
    keepGoing: false,
    prioritized: [],
    autoPrioritize: false,
  });
  assert.deepEqual(
    parsePlanArgs([BUILD_PLAN, KEEP_GOING_FLAG, PARALLEL_FLAG]),
    {
      name: BUILD_PLAN,
      parallel: true,
      keepGoing: true,
      prioritized: [],
      autoPrioritize: false,
    },
  );
  assert.ok(parsePlanArgs([BUILD_PLAN, '--unexpected']).error);
  assert.match(parsePlanArgs([]).error, /unknown script plan/);
});

test('runScriptPlan handles parallel execution and prerequisites', async () => {
  const events = [];
  const run = async (job) => {
    events.push(`${job.scope}:start`);
    await new Promise((resolve) => setTimeout(resolve, 5));
    events.push(`${job.scope}:done`);
    return { job, code: 0, ms: 5, tail: '' };
  };
  const result = await runScriptPlan(BUILD_PLAN, { parallel: true, run });
  assert.equal(result.failed, 0);
  assert.ok(events.slice(0, 2).every((event) => event.endsWith(':start')));

  const started = [];
  let buildFinished = false;
  await runScriptPlan(E2E_PLAN, {
    parallel: true,
    run: async (job) => {
      started.push(job.name);
      if (job.name === 'build') {
        await new Promise((resolve) => setTimeout(resolve, 5));
        buildFinished = true;
      } else if (job.name === ALMOST_APPLY_E2E) {
        assert.equal(buildFinished, true);
      }
      return { job, code: 0, ms: 5, tail: '' };
    },
  });
  assert.ok(started.indexOf(ALMOST_APPLY_E2E) > started.indexOf(BUILD_PLAN));
  assert.deepEqual(started.toSorted(), [
    'build',
    ALMOST_APPLY_E2E,
    'e2e job-tracker',
    'e2e portfolio',
  ]);
});

test('coverage and test-scripts plans have long timeouts', async () => {
  const coverageJobs = await collectPlanJobs(COVERAGE_PLAN);
  assert.equal(coverageJobs.length, 2);
  assert.ok(
    coverageJobs.every((job) => job.timeoutMs > DEFAULT_JOB_TIMEOUT_MS),
  );

  const packageJson = JSON.parse(
    readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
  );
  assert.equal(
    packageJson.scripts[SCRIPT_TESTS_PLAN],
    `node scripts/run-script-plan.mjs ${SCRIPT_TESTS_PLAN}`,
  );
  assert.deepEqual(
    parsePlanArgs([SCRIPT_TESTS_PLAN, KEEP_GOING_FLAG, PARALLEL_FLAG]),
    {
      name: SCRIPT_TESTS_PLAN,
      parallel: true,
      keepGoing: true,
      prioritized: [],
      autoPrioritize: false,
    },
  );

  const scriptJobs = await collectPlanJobs(SCRIPT_TESTS_PLAN);
  assert.equal(scriptJobs.length, 1);
  assert.equal(scriptJobs[0].scope, 'repo-wide');
  assert.deepEqual(scriptJobs[0].argv, [
    process.execPath,
    path.join(ROOT, 'scripts/run-scripts-coverage.mjs'),
  ]);
  assert.ok(scriptJobs[0].timeoutMs > DEFAULT_JOB_TIMEOUT_MS);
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
