import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_JOB_TIMEOUT_MS } from './script-orchestrator.mjs';
import { npmJob, SCRIPT_PLANS, toolJob } from './script-plan-definitions.mjs';
import { TOOLING_LINT_TARGETS } from './script-plan-scopes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('npmJob supports direct invocation without npm_execpath', () => {
  const job = npmJob('check', 'repo', 'career-hub', '');
  const executable = process.platform === 'win32' ? 'npm.cmd' : 'npm';

  assert.deepEqual(job.argv, [
    executable,
    'run',
    'check',
    '--workspace',
    'career-hub',
  ]);
  assert.equal(job.shell, process.platform === 'win32');
});

test('toolJob reports a missing node_modules entrypoint', () => {
  assert.throws(
    () =>
      toolJob('missing tool', 'repo', ['missing-package', 'missing-bin'], []),
    /Missing tool entrypoint for missing tool/,
  );
});

const LINT_WORKSPACE_SCOPES = [
  'apps/almost-apply',
  'apps/apply-agent',
  'apps/job-tracker',
  'apps/professional-portfolio',
  'packages/i18n',
  'packages/ui',
  'repo-tooling',
];

function lintPlanJobs(name) {
  const jobs = SCRIPT_PLANS[name];
  assert.ok(jobs, `missing plan for ${name}`);
  return jobs;
}

function eslintJobsOf(jobs) {
  return jobs.filter((job) =>
    job.argv.some((arg) => arg.endsWith('eslint.js')),
  );
}

test('lint plans fan eslint out per workspace scope plus repo tooling', () => {
  for (const name of ['check-lint', 'lint-fix']) {
    const jobs = lintPlanJobs(name);
    const scopes = jobs.map((job) => job.scope).toSorted();
    const expected = [...LINT_WORKSPACE_SCOPES];
    if (name === 'lint-fix') expected.push('repo-wide');
    assert.deepEqual(scopes, expected.toSorted());
    const eslintJobs = eslintJobsOf(jobs);
    assert.equal(
      eslintJobs.length,
      name === 'lint-fix' ? jobs.length - 1 : jobs.length,
      `${name}: eslint job count`,
    );
    for (const job of eslintJobs) {
      assert.ok(
        job.timeoutMs > DEFAULT_JOB_TIMEOUT_MS,
        `${name}: ${job.id} timeout`,
      );
    }
  }
});

test('lint-fix plan autofixes with oxlint and eslint --fix', () => {
  const jobs = lintPlanJobs('lint-fix');
  assert.ok(jobs.every((job) => job.argv.includes('--fix')));
  const oxlint = jobs.find((job) => job.name === 'oxlint-fix');
  assert.ok(oxlint, 'lint-fix: missing oxlint-fix job');
  assert.deepEqual(oxlint.argv.slice(2, 6), [
    '--fix',
    '--deny-warnings',
    '-D',
    'correctness',
  ]);
});

test('lint plan scopes cover every workspace directory on disk', () => {
  const scopes = new Set(SCRIPT_PLANS['check-lint'].map((job) => job.scope));
  for (const group of ['apps', 'packages']) {
    for (const entry of readdirSync(path.join(ROOT, group), {
      withFileTypes: true,
    })) {
      if (!entry.isDirectory()) continue;
      assert.ok(
        scopes.has(`${group}/${entry.name}`),
        `no lint job for workspace ${group}/${entry.name}`,
      );
    }
  }
  for (const target of TOOLING_LINT_TARGETS) {
    assert.ok(
      existsSync(path.join(ROOT, target)),
      `tooling lint target missing: ${target}`,
    );
  }
});
