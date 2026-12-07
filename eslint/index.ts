// @career-hub/eslint-plugin - local ESLint plugin.
//
// Shape follows published plugins (eslint-plugin-env-example et al.): a
// default-exported plugin object with `meta`, `rules`, and a self-contained
// `configs.recommended` that consumers spread into their flat config:
//
//   import careerHub from '@career-hub/eslint-plugin';
//   export default [...careerHub.configs.recommended];
//
// `recommended` bundles three scopes: the env-example wiring (undeclared
// env reads), this package's own AST rules over source/tooling dirs, and
// parser-agnostic filename rules over every linted file (`**`).

import type { ESLint, Linter } from 'eslint';
import envExample from 'eslint-plugin-env-example';
import noLintSuppressions from './rules/no-lint-suppressions';
import noLongConditionalChains from './rules/no-long-conditional-chains';
import noNumericSuffix from './rules/no-numeric-suffix';
import { stubParser } from './stub-parser';

const plugin: ESLint.Plugin = {
  meta: { name: '@career-hub/eslint-plugin' },
  rules: {
    'no-long-conditional-chains': noLongConditionalChains,
    'no-lint-suppressions': noLintSuppressions,
    'no-numeric-suffix': noNumericSuffix,
  },
};

// Dirs the AST rules cover: application/package sources plus repo tooling,
// restricted to lintable extensions.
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
    // .env.example per file); spec/test files are exempt by convention.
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
      'career-hub/no-long-conditional-chains': 'error',
      'career-hub/no-lint-suppressions': 'error',
    },
  },
  {
    // Filename rules are parser-agnostic: `**` gives the check every
    // linted file, JS or not (`**/*` does not match nested paths in flat
    // config). Consumers add rule options (e.g. `allow`) in a later
    // config entry - see docs/rules/no-numeric-suffix.md.
    name: '@career-hub/eslint-plugin/no-numeric-suffix',
    files: ['**'],
    plugins: { 'career-hub': plugin },
    rules: { 'career-hub/no-numeric-suffix': 'error' },
  },
  {
    // Non-JS files still need a parser to be linted at all. The stub gives
    // them an empty Program so parser-agnostic rules see every file;
    // content rules never match them. `max-lines` is the one universal
    // rule consumers enable - doc length is not a defect.
    name: '@career-hub/eslint-plugin/non-js-stub-parser',
    files: ['**'],
    ignores: ['**/*.{cjs,js,jsx,mjs,cts,mts,ts,tsx}'],
    languageOptions: { parser: stubParser },
    rules: { 'max-lines': 'off' },
  },
];

plugin.configs = { recommended };

export default plugin;
