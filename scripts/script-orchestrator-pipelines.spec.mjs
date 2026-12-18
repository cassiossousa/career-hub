import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { createTypeGenerationJobs } from '../apps/job-tracker/scripts/sync-api-contract.mjs';
import { createLighthouseJobs } from '../apps/professional-portfolio/scripts/run-lighthouse-audit.mjs';
import { createWorkspaceInstallJobs } from './check-workspace-install.mjs';

const JOB_TRACKER_WORKSPACE = 'job-tracker';

test('workspace install and build are sequential pipeline jobs', () => {
  const tmp = path.join(process.cwd(), 'workspace-copy');
  const jobs = createWorkspaceInstallJobs(tmp, JOB_TRACKER_WORKSPACE);
  assert.deepEqual(
    jobs.map(({ argv }) => argv),
    [
      [
        'npm',
        'install',
        '--workspace',
        JOB_TRACKER_WORKSPACE,
        '--include-workspace-root=false',
        '--no-audit',
        '--no-fund',
      ],
      ['npm', 'run', 'build', '--workspace', JOB_TRACKER_WORKSPACE],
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
  assert.ok(
    jobs.every(
      (job) => path.basename(job.cwd) === path.basename(process.cwd()),
    ),
  );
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
