// Tests for scripts/script-orchestrator.mjs - run with
// `node --test scripts/script-orchestrator.spec.mjs`.
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { createTypeGenerationJobs } from '../apps/job-tracker/scripts/sync-api-contract.mjs';
import { createLighthouseJobs } from '../apps/professional-portfolio/scripts/lighthouse-run.mjs';
import { createWorkspaceInstallJobs } from './check-workspace-install.mjs';
import {
  formatJobLabel,
  isMainModule,
  resolveConcurrency,
  runJob,
  runParallel,
  runPipeline,
  runPlan,
  runSequential,
} from './script-orchestrator.mjs';

test('isMainModule matches only the resolved entry script', () => {
  const scriptPath = path.resolve('scripts/verify-all.mjs');
  const scriptUrl = pathToFileURL(scriptPath).href;
  assert.equal(isMainModule(scriptUrl, scriptPath), true);
  assert.equal(isMainModule('file:///other/script.mjs', scriptPath), false);
  assert.equal(isMainModule(scriptUrl, undefined), false);
});

test('resolveConcurrency applies a hard cap', () => {
  assert.equal(resolveConcurrency({ concurrency: 100 }), 8);
  assert.equal(resolveConcurrency({ concurrency: 0 }), 1);
  assert.equal(resolveConcurrency({ concurrency: 3 }), 3);
});

test('runJob validates argv and captures child output', async () => {
  const invalid = await runJob({});
  assert.equal(invalid.code, 1);
  assert.match(invalid.tail, /argv is required/);

  const result = await runJob({
    argv: [process.execPath, '-e', 'process.stdout.write("child-output")'],
    cwd: process.cwd(),
    timeoutMs: 5_000,
  });
  assert.equal(result.code, 0);
  assert.match(result.tail, /child-output/);
});

test('runJob forwards a job-specific environment to its child', async () => {
  const result = await runJob({
    argv: [
      process.execPath,
      '-e',
      'process.stdout.write(process.env.CAREER_HUB_ORCHESTRATOR_TEST ?? "")',
    ],
    cwd: process.cwd(),
    env: {
      ...process.env,
      CAREER_HUB_ORCHESTRATOR_TEST: 'job-env',
    },
    timeoutMs: 5_000,
  });
  assert.equal(result.code, 0);
  assert.equal(result.tail, 'job-env');
});

function makeSequentialFailureProbe() {
  const calls = [];
  const jobs = ['a', 'b', 'c'].map((name) => ({ name }));
  const run = async (job) => {
    calls.push(job.name);
    return { job, code: job.name === 'b' ? 1 : 0, ms: 1, tail: '' };
  };
  return { calls, jobs, run };
}

test('runSequential fail-fast stops after the first failure', async () => {
  const { calls, jobs, run } = makeSequentialFailureProbe();
  const result = await runSequential(jobs, { run });
  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(result.failed, 1);
  assert.equal(result.results.length, 2);
});

test('runPipeline rejects on the first failed command with its output', async () => {
  const { calls, jobs, run } = makeSequentialFailureProbe();
  await assert.rejects(
    runPipeline(jobs, {
      run: async (job) => ({
        ...(await run(job)),
        tail: job.name === 'b' ? 'command failed' : '',
      }),
    }),
    /b failed with exit code 1\ncommand failed/,
  );
  assert.deepEqual(calls, ['a', 'b']);
});

test('workspace install and build are sequential pipeline jobs', () => {
  const tmp = path.join(process.cwd(), 'workspace-copy');
  const jobs = createWorkspaceInstallJobs(tmp, 'job-tracker');
  assert.deepEqual(
    jobs.map(({ argv }) => argv),
    [
      [
        'npm',
        'install',
        '--workspace',
        'job-tracker',
        '--include-workspace-root=false',
        '--no-audit',
        '--no-fund',
      ],
      ['npm', 'run', 'build', '--workspace', 'job-tracker'],
    ],
  );
  assert.ok(jobs.every((job) => job.cwd === tmp));
});

test('API type generation runs before formatting with the requested paths', () => {
  const spec = path.resolve('contract', 'openapi.json');
  const output = path.resolve('generated', 'openapi.ts');
  const jobs = createTypeGenerationJobs(spec, output);

  assert.equal(jobs.length, 2);
  assert.equal(jobs[0].name, 'generate OpenAPI types');
  assert.deepEqual(jobs[0].argv.slice(2), [
    spec,
    '-o',
    output,
    '--default-non-nullable',
    'false',
  ]);
  assert.equal(jobs[1].name, 'format generated types');
  assert.equal(jobs[1].argv.at(-1), output);
  assert.ok(jobs.every((job) => path.basename(job.cwd) === 'career-hub'));
});

test('Lighthouse build precedes CI and both jobs receive the environment', () => {
  const env = { CHROME_PATH: 'chromium-path' };
  const jobs = createLighthouseJobs(env, false);

  assert.deepEqual(
    jobs.map(({ argv }) => argv),
    [
      ['npm', 'run', 'build'],
      ['npx', 'lhci', 'autorun'],
    ],
  );
  assert.ok(jobs.every((job) => job.env === env));
  assert.deepEqual(
    createLighthouseJobs(env, true).map(({ argv }) => argv),
    [['npx', 'lhci', 'autorun']],
  );
});

test('runSequential keep-going executes every job', async () => {
  const { calls, jobs, run } = makeSequentialFailureProbe();
  const result = await runSequential(jobs, { keepGoing: true, run });
  assert.deepEqual(calls, ['a', 'b', 'c']);
  assert.equal(result.failed, 1);
});

test('runParallel honors the concurrency limit', async () => {
  let active = 0;
  let maxActive = 0;
  const jobs = Array.from({ length: 6 }, (_, index) => ({
    name: `job-${index}`,
  }));
  const run = async (job) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    return { job, code: 0, ms: 5, tail: '' };
  };
  await runParallel(jobs, { concurrency: 2, run });
  assert.equal(maxActive, 2);
});

test('formatJobLabel includes scope and name', () => {
  assert.equal(
    formatJobLabel({
      name: 'prettier',
      scope: 'apps/job-tracker',
      fileCount: 12,
    }),
    'apps/job-tracker | prettier (12 files)',
  );
  assert.equal(
    formatJobLabel({ name: 'types', scope: 'repo-wide' }),
    'repo-wide | types',
  );
});

test('runPlan starts dependents as soon as prerequisites finish', async () => {
  const started = [];
  let lintFinished = false;
  let releaseBuild;
  let releaseLint;
  let onBundleStart;
  const buildResult = new Promise((resolve) => {
    releaseBuild = resolve;
  });
  const lintResult = new Promise((resolve) => {
    releaseLint = resolve;
  });
  const bundleStarted = new Promise((resolve) => {
    onBundleStart = resolve;
  });
  const jobs = [
    { id: 'build', name: 'build' },
    { id: 'lint', name: 'lint' },
    { id: 'bundle', name: 'bundle', dependsOn: ['build'] },
  ];
  const run = async (job) => {
    started.push(job.id);
    if (job.id === 'build') return buildResult;
    if (job.id === 'lint') {
      return lintResult.then(() => {
        lintFinished = true;
        return { job, code: 0, ms: 1, tail: '' };
      });
    }
    onBundleStart();
    assert.equal(lintFinished, false);
    return { job, code: 0, ms: 1, tail: '' };
  };

  const plan = runPlan(jobs, { parallel: true, run });
  assert.deepEqual(started, ['build', 'lint']);
  releaseBuild({ job: jobs[0], code: 0, ms: 1, tail: '' });
  await bundleStarted;
  assert.equal(lintFinished, false);
  releaseLint({ job: jobs[1], code: 0, ms: 1, tail: '' });

  const result = await plan;
  assert.equal(result.failed, 0);
  assert.ok(started.includes('bundle'));
});

test('runPlan skips failed dependents but continues independent work', async () => {
  const calls = [];
  const jobs = [
    { id: 'prerequisite', name: 'prepare' },
    { id: 'unrelated', name: 'docs' },
    {
      id: 'blocked',
      name: 'package',
      dependsOn: ['prerequisite'],
    },
  ];
  const run = async (job) => {
    calls.push(job.id);
    return {
      job,
      code: job.id === 'prerequisite' ? 1 : 0,
      ms: 1,
      tail: '',
    };
  };
  const result = await runPlan(jobs, {
    parallel: true,
    keepGoing: true,
    run,
  });
  assert.deepEqual(calls, ['prerequisite', 'unrelated']);
  assert.equal(result.failed, 2);
  assert.match(result.results[2].tail, /prerequisite.*prerequisite/);
});

test('runPlan rejects missing prerequisites and cycles before execution', async () => {
  await assert.rejects(runPlan([{ id: '', name: 'task' }]), /non-empty id/);
  await assert.rejects(
    runPlan([
      { id: 'duplicate', name: 'first' },
      { id: 'duplicate', name: 'second' },
    ]),
    /Duplicate planned job id/,
  );
  await assert.rejects(
    runPlan([{ id: 'task', name: 'task', dependsOn: ['missing'] }]),
    /Unknown prerequisite/,
  );
  await assert.rejects(
    runPlan([
      { id: 'first', name: 'first', dependsOn: ['second'] },
      { id: 'second', name: 'second', dependsOn: ['first'] },
    ]),
    /prerequisite cycle/,
  );
});

test('runPlan attaches the job when a runner omits it', async () => {
  const job = { id: 'task', name: 'task' };
  const result = await runPlan([job], {
    run: async () => ({ code: 0, ms: 1, tail: '' }),
  });
  assert.equal(result.results[0].job, job);
});
