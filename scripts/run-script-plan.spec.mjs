// Tests for scripts/run-script-plan.mjs - run with
// `node --test scripts/run-script-plan.spec.mjs`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  parsePlanArgs,
  reportJob,
  runScriptPlan,
  SCRIPT_PLANS,
} from './run-script-plan.mjs';
import { DEFAULT_JOB_TIMEOUT_MS } from './script-orchestrator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function runCli(args) {
  return spawnSync(
    process.execPath,
    [path.join(ROOT, 'scripts/run-script-plan.mjs'), ...args],
    { cwd: ROOT, encoding: 'utf8' },
  );
}

test('parallel-capable plans declare identified jobs and dependencies', () => {
  for (const name of [
    'check:fast',
    'build',
    'check:arch',
    'check:bundle',
    'check:mutate:diff',
    'check:mutate:core',
    'test',
    'test:cov',
    'test:e2e',
  ]) {
    assert.ok(SCRIPT_PLANS[name], `missing plan for ${name}`);
    assert.ok(SCRIPT_PLANS[name].length > 0);
    assert.ok(SCRIPT_PLANS[name].every((job) => job.id));
  }
  const almostApplyE2e = SCRIPT_PLANS['test:e2e'].find(
    (job) => job.name === 'e2e almost-apply',
  );
  assert.deepEqual(almostApplyE2e?.dependsOn, ['apps/almost-apply:build']);
});

test('parsePlanArgs preserves keep-going and parallel as independent flags', () => {
  assert.deepEqual(parsePlanArgs(['build', '--keep-going']), {
    name: 'build',
    parallel: false,
    keepGoing: true,
  });
  assert.deepEqual(parsePlanArgs(['build', '--parallel']), {
    name: 'build',
    parallel: true,
    keepGoing: false,
  });
  assert.deepEqual(parsePlanArgs(['build', '--keep-going', '--parallel']), {
    name: 'build',
    parallel: true,
    keepGoing: true,
  });
  assert.ok(parsePlanArgs(['build', '--unexpected']).error);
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
  const result = await runScriptPlan('build', {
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
    } else if (job.name === 'e2e almost-apply') {
      assert.equal(buildFinished, true);
    }
    return { job, code: 0, ms: 5, tail: '' };
  };
  await runScriptPlan('test:e2e', { parallel: true, run });
  assert.ok(started.indexOf('e2e almost-apply') > started.indexOf('build'));
  assert.deepEqual(started.toSorted(), [
    'build',
    'e2e almost-apply',
    'e2e job-tracker',
    'e2e portfolio',
  ]);
});

test('coverage plans allow enough time for full parallel workspace suites', async () => {
  const jobs = [];
  await runScriptPlan('test:cov', {
    run: async (job) => {
      jobs.push(job);
      return { job, code: 0, ms: 1, tail: '' };
    },
  });

  assert.equal(jobs.length, 2);
  assert.ok(jobs.every((job) => job.timeoutMs > DEFAULT_JOB_TIMEOUT_MS));
});

test('CLI reports invalid plans and executes the requested fan-out', () => {
  const invalid = runCli(['missing']);
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /unknown script plan/);

  const valid = runCli(['check:fast', '--parallel']);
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
