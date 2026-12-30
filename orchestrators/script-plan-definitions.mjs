import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  longRunningJob,
  nodeJob,
  npmJob,
  toolJob,
} from './script-plan-jobs.mjs';
import { LINT_PLANS } from './script-plan-lint.mjs';
import {
  ALMOST_APPLY_SCOPE,
  ALMOST_APPLY_WORKSPACE,
  APPLY_AGENT_SCOPE,
  APPLY_AGENT_WORKSPACE,
  I18N_SCOPE,
  I18N_WORKSPACE,
  JOB_TRACKER_SCOPE,
  JOB_TRACKER_WORKSPACE,
  PORTFOLIO_SCOPE,
  PORTFOLIO_WORKSPACE,
  UI_SCOPE,
  UI_WORKSPACE,
} from './script-plan-scopes.mjs';

export { npmJob, toolJob };

const BUILD_SCRIPT = 'build';
const ARCH_SCRIPT = 'check-architecture';
const TEST_SCRIPT = 'check-test';
const COVERAGE_SCRIPT = 'check-coverage';
const SCRIPTS_TEST_SCRIPT = 'check-scripts';
const E2E_SCRIPT = 'check-e2e';
const COVERAGE_JOB = 'coverage tests';
// Jest --runInBand coverage is deliberately serial (Windows flake
// avoidance); the job-tracker suite alone needs well over the default
// long-running budget on Windows.
const COVERAGE_TIMEOUT_MS = 3_600_000;
const SCRIPTS_COVERAGE_JOB = 'scripts coverage';
const MUTATION_DIFF_NAME = 'mutation diff';
const MUTATION_CORE_NAME = 'mutation core';
const MUTATION_DIFF_SCRIPT = 'scripts/check-mutation-diff.mjs';
const MUTATION_CORE_SCRIPT = 'scripts/check-mutation-core.mjs';
const PLAYWRIGHT_CLI = ['@playwright', 'test', 'cli.js'];
const BUNDLE_BUDGET_SCRIPT = 'scripts/audit-bundle-budget.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Vendored dev-standards files are canonical upstream bytes - the drift gate
// rejects local edits, so the repo-wide oxlint sweep must skip them; upstream
// owns their lint hygiene. Mirrors the ESLint exemption in eslint.config.ts.
const VENDORED_IGNORE_ARGS = Object.keys(
  JSON.parse(readFileSync(path.join(ROOT, '.standards-sync.json'), 'utf8'))
    .files ?? {},
).flatMap((file) => ['--ignore-pattern', file]);

export const SCRIPT_PLANS = {
  ...LINT_PLANS,
  'check-fast': [
    toolJob(
      'oxlint',
      'repo-wide',
      ['oxlint', 'bin', 'oxlint'],
      [
        '--deny-warnings',
        '-D',
        'correctness',
        '-D',
        'suspicious',
        ...VENDORED_IGNORE_ARGS,
        '.',
      ],
    ),
    toolJob(
      'biome',
      'repo-wide',
      ['@biomejs', 'biome', 'bin', 'biome'],
      ['check', '.'],
    ),
  ],
  build: [
    // Vite builds exceed the 120s default job budget under verify-all
    // parallel load on Windows; same reasoning as the coverage timeout.
    longRunningJob(npmJob(BUILD_SCRIPT, PORTFOLIO_SCOPE, PORTFOLIO_WORKSPACE)),
    longRunningJob(
      npmJob(BUILD_SCRIPT, JOB_TRACKER_SCOPE, JOB_TRACKER_WORKSPACE),
    ),
  ],
  'check-architecture': [
    // depcruise prints "no violations" then keeps working; the 120s
    // default kills it before exit on slower machines.
    longRunningJob(npmJob(ARCH_SCRIPT, PORTFOLIO_SCOPE, PORTFOLIO_WORKSPACE)),
    longRunningJob(
      npmJob(ARCH_SCRIPT, JOB_TRACKER_SCOPE, JOB_TRACKER_WORKSPACE),
    ),
    longRunningJob(
      npmJob(ARCH_SCRIPT, ALMOST_APPLY_SCOPE, ALMOST_APPLY_WORKSPACE),
    ),
    longRunningJob(
      npmJob(ARCH_SCRIPT, APPLY_AGENT_SCOPE, APPLY_AGENT_WORKSPACE),
    ),
    longRunningJob(npmJob(ARCH_SCRIPT, UI_SCOPE, UI_WORKSPACE)),
    longRunningJob(npmJob(ARCH_SCRIPT, I18N_SCOPE, I18N_WORKSPACE)),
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
  'check-test': [
    longRunningJob(npmJob(TEST_SCRIPT, PORTFOLIO_SCOPE, PORTFOLIO_WORKSPACE)),
    longRunningJob(
      npmJob(TEST_SCRIPT, JOB_TRACKER_SCOPE, JOB_TRACKER_WORKSPACE),
    ),
    longRunningJob(npmJob(TEST_SCRIPT, UI_SCOPE, UI_WORKSPACE)),
    longRunningJob(npmJob(TEST_SCRIPT, I18N_SCOPE, I18N_WORKSPACE)),
    longRunningJob(
      npmJob(TEST_SCRIPT, ALMOST_APPLY_SCOPE, ALMOST_APPLY_WORKSPACE),
    ),
    longRunningJob(
      npmJob(TEST_SCRIPT, APPLY_AGENT_SCOPE, APPLY_AGENT_WORKSPACE),
    ),
  ],
  [COVERAGE_SCRIPT]: [
    {
      ...longRunningJob(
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
      timeoutMs: COVERAGE_TIMEOUT_MS,
    },
    {
      ...longRunningJob(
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
      timeoutMs: COVERAGE_TIMEOUT_MS,
    },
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
    longRunningJob(
      npmJob(BUILD_SCRIPT, ALMOST_APPLY_SCOPE, ALMOST_APPLY_WORKSPACE),
    ),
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
