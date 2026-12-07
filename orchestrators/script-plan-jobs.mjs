import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LONG_RUNNING_JOB_TIMEOUT_MS } from './script-orchestrator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE = process.execPath;

export const PORTFOLIO_SCOPE = 'apps/professional-portfolio';
export const PORTFOLIO_WORKSPACE = PORTFOLIO_SCOPE.slice('apps/'.length);
export const JOB_TRACKER_SCOPE = 'apps/job-tracker';
export const JOB_TRACKER_WORKSPACE = JOB_TRACKER_SCOPE.slice('apps/'.length);
export const UI_SCOPE = 'packages/ui';
export const UI_WORKSPACE = '@career-hub/ui';
export const I18N_SCOPE = 'packages/i18n';
export const I18N_WORKSPACE = '@career-hub/i18n';
export const ALMOST_APPLY_SCOPE = 'apps/almost-apply';
export const ESLINT_SCOPE = 'eslint';
export const ESLINT_WORKSPACE = '@career-hub/eslint-plugin';
export const TOOLING_SCOPE = 'repo-tooling';

export const ESLINT_BIN = ['eslint', 'bin', 'eslint.js'];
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
  'eslint',
  'eslintShared.ts',
  'eslintSpecRules.ts',
  'eslintToolingRules.ts',
  'commitlint.config.mjs',
  'lint-staged.config.mjs',
  ...EXTRA_LINT_TARGETS,
];
export const LINT_SCOPES = [
  PORTFOLIO_SCOPE,
  JOB_TRACKER_SCOPE,
  ALMOST_APPLY_SCOPE,
  UI_SCOPE,
  I18N_SCOPE,
];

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

export function nodeJob(name, scope, script, args = []) {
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

export function longRunningJob(job) {
  return { ...job, timeoutMs: LONG_RUNNING_JOB_TIMEOUT_MS };
}
