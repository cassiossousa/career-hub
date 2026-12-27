import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// career-hub scope constants + lint plan data. Repo-owned: the vendored
// orchestrators/script-plan-jobs.mjs carries only generic job constructors.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const PORTFOLIO_SCOPE = 'apps/professional-portfolio';
export const PORTFOLIO_WORKSPACE = PORTFOLIO_SCOPE.slice('apps/'.length);
export const JOB_TRACKER_SCOPE = 'apps/job-tracker';
export const JOB_TRACKER_WORKSPACE = JOB_TRACKER_SCOPE.slice('apps/'.length);
export const UI_SCOPE = 'packages/ui';
export const UI_WORKSPACE = '@career-hub/ui';
export const I18N_SCOPE = 'packages/i18n';
export const I18N_WORKSPACE = '@career-hub/i18n';
export const ALMOST_APPLY_SCOPE = 'apps/almost-apply';
export const ALMOST_APPLY_WORKSPACE = ALMOST_APPLY_SCOPE.slice('apps/'.length);
export const APPLY_AGENT_SCOPE = 'apps/apply-agent';
export const APPLY_AGENT_WORKSPACE = APPLY_AGENT_SCOPE.slice('apps/'.length);
export const TOOLING_SCOPE = 'repo-tooling';

// Non-source lint targets (doc/agent dirs + root-level files) live in
// scripts/lint-targets.txt - a data file, since a literal this size trips
// the data-literals gate. Non-JS files lint through the stub parser in
// eslint.config.ts.
const EXTRA_LINT_TARGETS = readFileSync(
  path.join(ROOT, 'scripts', 'lint-targets.txt'),
  'utf8',
)
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line !== '' && !line.startsWith('#'));

// Repo areas outside apps/* and packages/* that `eslint .` lints: the
// tooling dirs plus every lintable root-level file. Keep in sync with the
// flat config's coverage - the spec asserts each target exists on disk.
export const TOOLING_LINT_TARGETS = [
  'scripts',
  'orchestrators',
  'config',
  'eslint.config.ts',
  'eslintAgentRules.ts',
  'eslintShared.ts',
  'eslintSpecRules.ts',
  'eslintToolingRules.ts',
  ...EXTRA_LINT_TARGETS,
];
export const LINT_SCOPES = [
  PORTFOLIO_SCOPE,
  JOB_TRACKER_SCOPE,
  ALMOST_APPLY_SCOPE,
  APPLY_AGENT_SCOPE,
  UI_SCOPE,
  I18N_SCOPE,
];
