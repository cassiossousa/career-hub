import { ESLINT_BIN, longRunningJob, toolJob } from './script-plan-jobs.mjs';
import {
  LINT_SCOPES,
  TOOLING_LINT_TARGETS,
  TOOLING_SCOPE,
} from './script-plan-scopes.mjs';

function eslintJob(name, scope, args) {
  return longRunningJob(toolJob(name, scope, ESLINT_BIN, args));
}

function eslintPlan(name, fix) {
  const flag = fix ? ['--fix'] : [];
  return [
    ...LINT_SCOPES.map((scope) => eslintJob(name, scope, [...flag, scope])),
    eslintJob(name, TOOLING_SCOPE, [...flag, ...TOOLING_LINT_TARGETS]),
  ];
}

// Typed ESLint (~95s serial) fans out one process per workspace plus a
// repo-tooling scope - disjoint file sets make --fix safe in parallel.
export const LINT_PLANS = {
  'check-lint': eslintPlan('eslint', false),
  'lint-fix': eslintPlan('eslint-fix', true),
};
