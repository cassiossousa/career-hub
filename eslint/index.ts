// @career-hub/eslint-plugin - the monorepo's local ESLint plugin.
//
// Shape follows published plugins (eslint-plugin-env-example et al.): a
// default-exported plugin object with `meta`, `rules`, and a self-contained
// `configs.recommended` that consumers spread into their flat config:
//
//   import careerHub from '@career-hub/eslint-plugin';
//   export default [...careerHub.configs.recommended];
//
// `recommended` bundles two scopes: the env-example wiring (undeclared env
// reads; the stale-docs direction stays with scripts/check-environment-
// variables.mjs) and this package's own rules over the dirs the retired
// check-*.mjs scripts scanned.

import type { ESLint, Linter } from 'eslint';
import envExample from 'eslint-plugin-env-example';
import noLintSuppressions from './rules/no-lint-suppressions';
import noLongOrChain from './rules/no-long-or-chain';

const plugin: ESLint.Plugin = {
  meta: { name: '@career-hub/eslint-plugin' },
  rules: {
    'no-long-or-chain': noLongOrChain,
    'no-lint-suppressions': noLintSuppressions,
  },
};

// Scope mirrors the retired scripts' SCAN_DIRS (apps, packages, scripts,
// orchestrators) plus this workspace, restricted to lintable extensions.
const LOCAL_RULE_SCOPE = [
  'apps/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
  'packages/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
  'scripts/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
  'orchestrators/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
  'eslint/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
];

const recommended: Linter.Config[] = [
  {
    name: '@career-hub/eslint-plugin/env-example',
    // Undeclared env reads fail lint (the plugin finds the nearest
    // .env.example per file); spec/test files are exempt, same as the
    // script gate's convention.
    files: [
      'apps/*/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
      'apps/*/vite.config.ts',
    ],
    ignores: ['**/*.spec.*', '**/*.test.*'],
    plugins: { 'env-example': envExample as ESLint.Plugin },
    rules: {
      'env-example/no-undeclared-env': 'error',
      'env-example/no-dynamic-env': 'warn',
    },
  },
  {
    name: '@career-hub/eslint-plugin/local-rules',
    files: LOCAL_RULE_SCOPE,
    plugins: { 'career-hub': plugin },
    rules: {
      'career-hub/no-long-or-chain': 'error',
      'career-hub/no-lint-suppressions': 'error',
    },
  },
];

plugin.configs = { recommended };

export default plugin;
