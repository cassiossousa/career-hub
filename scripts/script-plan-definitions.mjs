import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LONG_RUNNING_JOB_TIMEOUT_MS } from './script-orchestrator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE = process.execPath;

export function npmJob(
  name,
  scope,
  workspace,
  npmExecPath = process.env.npm_execpath,
) {
  const command = ['run', name, '--workspace', workspace];
  return {
    id: `${scope}:${name}`,
    name,
    scope,
    argv: npmExecPath
      ? [NODE, npmExecPath, ...command]
      : [process.platform === 'win32' ? 'npm.cmd' : 'npm', ...command],
    cwd: ROOT,
    shell: !npmExecPath && process.platform === 'win32',
    streamOutput: true,
  };
}

function nodeJob(name, scope, script, args = []) {
  return {
    id: `${scope}:${name}`,
    name,
    scope,
    argv: [NODE, path.join(ROOT, script), ...args],
    cwd: ROOT,
    streamOutput: true,
  };
}

export function toolJob(name, scope, bin, args) {
  const executable = path.join(ROOT, 'node_modules', ...bin);
  if (!existsSync(executable)) {
    throw new Error(`Missing tool entrypoint for ${name}: ${executable}`);
  }
  return {
    id: `${scope}:${name}`,
    name,
    scope,
    argv: [NODE, executable, ...args],
    cwd: ROOT,
    streamOutput: true,
  };
}

function longRunningJob(job) {
  return { ...job, timeoutMs: LONG_RUNNING_JOB_TIMEOUT_MS };
}

export const SCRIPT_PLANS = {
  'check:fast': [
    toolJob(
      'oxlint',
      'repo-wide',
      ['oxlint', 'bin', 'oxlint'],
      ['--deny-warnings', '-D', 'correctness', '-D', 'suspicious', '.'],
    ),
    toolJob(
      'biome',
      'repo-wide',
      ['@biomejs', 'biome', 'bin', 'biome'],
      ['check', '.'],
    ),
  ],
  build: [
    npmJob('build', 'apps/professional-portfolio', 'professional-portfolio'),
    npmJob('build', 'apps/job-tracker', 'job-tracker'),
  ],
  'check:arch': [
    npmJob(
      'check:arch',
      'apps/professional-portfolio',
      'professional-portfolio',
    ),
    npmJob('check:arch', 'apps/job-tracker', 'job-tracker'),
  ],
  'check:bundle': [
    nodeJob(
      'bundle budget',
      'apps/professional-portfolio',
      'scripts/audit-bundle-budget.mjs',
      ['apps/professional-portfolio'],
    ),
    nodeJob(
      'bundle budget',
      'apps/job-tracker',
      'scripts/audit-bundle-budget.mjs',
      ['apps/job-tracker', '--js-limit-kb', '450'],
    ),
  ],
  'check:mutate:diff': [
    longRunningJob(
      nodeJob(
        'mutation diff',
        'apps/professional-portfolio',
        'scripts/check-mutation-diff.mjs',
        ['apps/professional-portfolio'],
      ),
    ),
    longRunningJob(
      nodeJob(
        'mutation diff',
        'apps/job-tracker',
        'scripts/check-mutation-diff.mjs',
        ['apps/job-tracker'],
      ),
    ),
    longRunningJob(
      nodeJob(
        'mutation diff',
        'packages/ui',
        'scripts/check-mutation-diff.mjs',
        ['packages/ui'],
      ),
    ),
  ],
  'check:mutate:core': [
    longRunningJob(
      nodeJob(
        'mutation core',
        'apps/professional-portfolio',
        'scripts/check-mutation-core.mjs',
        ['apps/professional-portfolio'],
      ),
    ),
    longRunningJob(
      nodeJob(
        'mutation core',
        'apps/job-tracker',
        'scripts/check-mutation-core.mjs',
        ['apps/job-tracker'],
      ),
    ),
    longRunningJob(
      nodeJob(
        'mutation core',
        'packages/ui',
        'scripts/check-mutation-core.mjs',
        ['packages/ui'],
      ),
    ),
  ],
  test: [
    longRunningJob(
      npmJob('test', 'apps/professional-portfolio', 'professional-portfolio'),
    ),
    longRunningJob(npmJob('test', 'apps/job-tracker', 'job-tracker')),
    longRunningJob(npmJob('test', 'packages/ui', '@career-hub/ui')),
    longRunningJob(npmJob('test', 'packages/i18n', '@career-hub/i18n')),
    longRunningJob(npmJob('test', 'apps/almost-apply', 'almost-apply')),
  ],
  'test:cov': [
    longRunningJob(
      toolJob(
        'coverage tests',
        'apps/professional-portfolio',
        ['jest', 'bin', 'jest.js'],
        [
          '--config',
          'apps/professional-portfolio/jest.config.cjs',
          '--coverage',
          '--runInBand',
        ],
      ),
    ),
    longRunningJob(
      toolJob(
        'coverage tests',
        'apps/job-tracker',
        ['jest', 'bin', 'jest.js'],
        [
          '--config',
          'apps/job-tracker/jest.config.cjs',
          '--coverage',
          '--runInBand',
        ],
      ),
    ),
  ],
  'test:e2e': [
    npmJob('build', 'apps/almost-apply', 'almost-apply'),
    longRunningJob(
      toolJob(
        'e2e portfolio',
        'apps/professional-portfolio',
        ['@playwright', 'test', 'cli.js'],
        [
          'test',
          '--config',
          'apps/professional-portfolio/playwright.config.ts',
        ],
      ),
    ),
    longRunningJob(
      toolJob(
        'e2e job-tracker',
        'apps/job-tracker',
        ['@playwright', 'test', 'cli.js'],
        ['test', '--config', 'apps/job-tracker/playwright.config.ts'],
      ),
    ),
    {
      ...longRunningJob(
        toolJob(
          'e2e almost-apply',
          'apps/almost-apply',
          ['@playwright', 'test', 'cli.js'],
          ['test', '--config', 'apps/almost-apply/playwright.config.ts'],
        ),
      ),
      dependsOn: ['apps/almost-apply:build'],
    },
  ],
};
