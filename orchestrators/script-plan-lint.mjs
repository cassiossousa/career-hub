import { ESLINT_BIN, longRunningJob, toolJob } from './script-plan-jobs.mjs';
import {
  LINT_SCOPES,
  TOOLING_LINT_TARGETS,
  TOOLING_SCOPE,
} from './script-plan-scopes.mjs';

// Typed ESLint fans out one process per workspace plus a repo-tooling
// scope. The generic 600s long-running budget assumes CI hardware; under
// `verify-all --parallel` on Windows the project-service cold start can
// exceed it, so eslint jobs get a wider budget - the gate itself is
// unchanged, only the timeout.
const ESLINT_TIMEOUT_MS = 1_800_000;

function eslintJob(name, scope, args) {
  return {
    ...longRunningJob(toolJob(name, scope, ESLINT_BIN, args)),
    timeoutMs: ESLINT_TIMEOUT_MS,
  };
}

function eslintPlan(name, fix) {
  const flag = fix ? ['--fix'] : [];
  return [
    ...LINT_SCOPES.map((scope) => eslintJob(name, scope, [...flag, scope])),
    eslintJob(name, TOOLING_SCOPE, [...flag, ...TOOLING_LINT_TARGETS]),
  ];
}

const OXLINT_BIN = ['oxlint', 'bin', 'oxlint'];
const OXLINT_CHECK_ARGS = [
  '--deny-warnings',
  '-D',
  'correctness',
  '-D',
  'suspicious',
];

// Typed ESLint (~95s serial) fans out one process per workspace plus a
// repo-tooling scope - disjoint file sets make --fix safe in parallel.
// oxlint is single-pass repo-wide: --fix applies the same rules check-fast
// enforces, so lint-fix stays the complete "fix every fast lint" entry.
export const LINT_PLANS = {
  'check-lint': eslintPlan('eslint', false),
  'lint-fix': [
    ...eslintPlan('eslint-fix', true),
    toolJob('oxlint-fix', 'repo-wide', OXLINT_BIN, [
      '--fix',
      ...OXLINT_CHECK_ARGS,
      '.',
    ]),
  ],
};
