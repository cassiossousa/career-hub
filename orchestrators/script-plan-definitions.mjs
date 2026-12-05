import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LONG_RUNNING_JOB_TIMEOUT_MS } from './script-orchestrator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE = process.execPath;
const PORTFOLIO_SCOPE = 'apps/professional-portfolio';
const PORTFOLIO_WORKSPACE = PORTFOLIO_SCOPE.slice('apps/'.length);
const JOB_TRACKER_SCOPE = 'apps/job-tracker';
const JOB_TRACKER_WORKSPACE = JOB_TRACKER_SCOPE.slice('apps/'.length);
const UI_SCOPE = 'packages/ui';
const UI_WORKSPACE = '@career-hub/ui';
const I18N_SCOPE = 'packages/i18n';
const I18N_WORKSPACE = '@career-hub/i18n';
const ALMOST_APPLY_SCOPE = 'apps/almost-apply';
const BUILD_SCRIPT = 'build';
const ARCH_SCRIPT = 'check-architecture';
const TEST_SCRIPT = 'test';
const COVERAGE_SCRIPT = 'test-coverage';
const SCRIPTS_TEST_SCRIPT = 'test-scripts';
const E2E_SCRIPT = 'test-end-to-end';
const COVERAGE_JOB = 'coverage tests';
const SCRIPTS_COVERAGE_JOB = 'scripts coverage';
const MUTATION_DIFF_NAME = 'mutation diff';
const MUTATION_CORE_NAME = 'mutation core';
const MUTATION_DIFF_SCRIPT = 'scripts/check-mutation-diff.mjs';
const MUTATION_CORE_SCRIPT = 'scripts/check-mutation-core.mjs';
const PLAYWRIGHT_CLI = ['@playwright', 'test', 'cli.js'];
const BUNDLE_BUDGET_SCRIPT = 'scripts/audit-bundle-budget.mjs';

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
  'check-fast': [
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
    npmJob(BUILD_SCRIPT, PORTFOLIO_SCOPE, PORTFOLIO_WORKSPACE),
    npmJob(BUILD_SCRIPT, JOB_TRACKER_SCOPE, JOB_TRACKER_WORKSPACE),
  ],
  'check-architecture': [
    npmJob(ARCH_SCRIPT, PORTFOLIO_SCOPE, PORTFOLIO_WORKSPACE),
    npmJob(ARCH_SCRIPT, JOB_TRACKER_SCOPE, JOB_TRACKER_WORKSPACE),
  ],
  'check-bundle-budget': [
    nodeJob('bundle budget', PORTFOLIO_SCOPE, BUNDLE_BUDGET_SCRIPT, [
      PORTFOLIO_SCOPE,
    ]),
    nodeJob('bundle budget', JOB_TRACKER_SCOPE, BUNDLE_BUDGET_SCRIPT, [
      JOB_TRACKER_SCOPE,
      '--js-limit-kb',
      '450',
    ]),
  ],
  'check-mutation-diff': [
    longRunningJob(
      nodeJob(MUTATION_DIFF_NAME, PORTFOLIO_SCOPE, MUTATION_DIFF_SCRIPT, [
        PORTFOLIO_SCOPE,
      ]),
    ),
    longRunningJob(
      nodeJob(MUTATION_DIFF_NAME, JOB_TRACKER_SCOPE, MUTATION_DIFF_SCRIPT, [
        JOB_TRACKER_SCOPE,
      ]),
    ),
    longRunningJob(
      nodeJob(MUTATION_DIFF_NAME, UI_SCOPE, MUTATION_DIFF_SCRIPT, [UI_SCOPE]),
    ),
  ],
  'check-mutation-core': [
    longRunningJob(
      nodeJob(MUTATION_CORE_NAME, PORTFOLIO_SCOPE, MUTATION_CORE_SCRIPT, [
        PORTFOLIO_SCOPE,
      ]),
    ),
    longRunningJob(
      nodeJob(MUTATION_CORE_NAME, JOB_TRACKER_SCOPE, MUTATION_CORE_SCRIPT, [
        JOB_TRACKER_SCOPE,
      ]),
    ),
    longRunningJob(
      nodeJob(MUTATION_CORE_NAME, UI_SCOPE, MUTATION_CORE_SCRIPT, [UI_SCOPE]),
    ),
  ],
  test: [
    longRunningJob(npmJob(TEST_SCRIPT, PORTFOLIO_SCOPE, PORTFOLIO_WORKSPACE)),
    longRunningJob(
      npmJob(TEST_SCRIPT, JOB_TRACKER_SCOPE, JOB_TRACKER_WORKSPACE),
    ),
    longRunningJob(npmJob(TEST_SCRIPT, UI_SCOPE, UI_WORKSPACE)),
    longRunningJob(npmJob(TEST_SCRIPT, I18N_SCOPE, I18N_WORKSPACE)),
    longRunningJob(npmJob(TEST_SCRIPT, ALMOST_APPLY_SCOPE, 'almost-apply')),
  ],
  [COVERAGE_SCRIPT]: [
    longRunningJob(
      toolJob(
        COVERAGE_JOB,
        PORTFOLIO_SCOPE,
        ['jest', 'bin', 'jest.js'],
        [
          '--config',
          `${PORTFOLIO_SCOPE}/jest.config.cjs`,
          '--coverage',
          '--runInBand',
        ],
      ),
    ),
    longRunningJob(
      toolJob(
        COVERAGE_JOB,
        JOB_TRACKER_SCOPE,
        ['jest', 'bin', 'jest.js'],
        [
          '--config',
          `${JOB_TRACKER_SCOPE}/jest.config.cjs`,
          '--coverage',
          '--runInBand',
        ],
      ),
    ),
  ],
  [SCRIPTS_TEST_SCRIPT]: [
    longRunningJob(
      nodeJob(
        SCRIPTS_COVERAGE_JOB,
        'repo-wide',
        'scripts/run-scripts-coverage.mjs',
      ),
    ),
  ],
  [E2E_SCRIPT]: [
    npmJob(BUILD_SCRIPT, ALMOST_APPLY_SCOPE, 'almost-apply'),
    longRunningJob(
      toolJob('e2e portfolio', PORTFOLIO_SCOPE, PLAYWRIGHT_CLI, [
        'test',
        '--config',
        'apps/professional-portfolio/playwright.config.ts',
      ]),
    ),
    longRunningJob(
      toolJob('e2e job-tracker', JOB_TRACKER_SCOPE, PLAYWRIGHT_CLI, [
        'test',
        '--config',
        'apps/job-tracker/playwright.config.ts',
      ]),
    ),
    {
      ...longRunningJob(
        toolJob('e2e almost-apply', ALMOST_APPLY_SCOPE, PLAYWRIGHT_CLI, [
          'test',
          '--config',
          'apps/almost-apply/playwright.config.ts',
        ]),
      ),
      dependsOn: ['apps/almost-apply:build'],
    },
  ],
};
