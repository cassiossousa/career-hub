import path from 'node:path';
import careerHubPlugin from '@career-hub/eslint-plugin';
import eslintReact from '@eslint-react/eslint-plugin';
import { defineConfig, globalIgnores, includeIgnoreFile } from 'eslint/config';
import agentlint from 'eslint-plugin-agentlint';
import aiGuard from 'eslint-plugin-ai-guard';
import checkFile from 'eslint-plugin-check-file';
import jest from 'eslint-plugin-jest';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import llmCore from 'eslint-plugin-llm-core';
import newWithError from 'eslint-plugin-new-with-error';
import noBarrelFiles from 'eslint-plugin-no-barrel-files';
import noRelativeImportPaths from 'eslint-plugin-no-relative-import-paths';
import playwright from 'eslint-plugin-playwright';
import reactHooks from 'eslint-plugin-react-hooks';
import reactYouMightNotNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect';
import regexp from 'eslint-plugin-regexp';
import security from 'eslint-plugin-security';
import sonarjs from 'eslint-plugin-sonarjs';
import testingLibrary from 'eslint-plugin-testing-library';
import tseslint from 'typescript-eslint';
import { agentRules } from './eslintAgentRules';
import { numericSuffixAllowlist } from './eslintNumericSuffixAllowlist';
import { APP_SOURCE_FILES } from './eslintShared';
import { specRules, specSyntaxRules } from './eslintSpecRules';
import { toolingRules } from './eslintToolingRules';

const eslintConfig = defineConfig([
  ...tseslint.configs.recommended,
  {
    // Register every plugin globally so `<plugin>/*` eslint-disable
    // directives resolve in any file - including zones where a plugin's
    // rules are intentionally scoped (e2e, specs, test helpers). Without
    // this, a disable comment outside a plugin's files scope fails with
    // "Definition for rule ... was not found".
    plugins: {
      '@eslint-react': eslintReact,
      'react-you-might-not-need-an-effect': reactYouMightNotNeedAnEffect,
      'jsx-a11y': jsxA11y,
      'react-hooks': reactHooks,
      sonarjs,
      agent: agentlint,
      'ai-guard': aiGuard,
      'llm-core': llmCore,
      'check-file': checkFile,
      'no-barrel-files': noBarrelFiles,
      jest,
      playwright,
      regexp,
      'new-with-error': newWithError,
      'no-relative-import-paths': noRelativeImportPaths,
      security,
      'testing-library': testingLibrary,
    },
  },
  {
    files: APP_SOURCE_FILES,
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Monorepo-wide file-length gate - same 240 physical lines as the
    // backend's pylint too-many-lines. Applies to every linted file:
    // src, specs, scripts, e2e. No per-file disables; split instead.
    rules: {
      'max-lines': ['error', { max: 240 }],
    },
  },
  {
    files: APP_SOURCE_FILES,
    ignores: [
      'apps/*/src/services/**',
      'apps/*/src/**/*.spec.ts',
      'apps/*/src/test/**',
      // testkit is the packages/ equivalent of the excluded test helpers -
      // its fs walkers take caller-supplied scan roots by design.
      'packages/*/testkit/**',
    ],
    rules: {
      ...security.configs.recommended.rules,
      'security/detect-object-injection': 'off',
    },
  },
  {
    // User-configured boundary patterns are the feature: the options page
    // lets the user write a label regex for their own sites. Matches run in
    // the user's own browser against their own pages, invalid patterns are
    // rejected at save time, and matching is try/catch-guarded - a bad
    // pattern can only slow the user's own tab.
    files: [
      'apps/almost-apply/src/boards/boundary.ts',
      'apps/almost-apply/src/ui/options/boundaryOptions.ts',
    ],
    rules: { 'security/detect-non-literal-regexp': 'off' },
  },
  {
    files: APP_SOURCE_FILES,
    ...eslintReact.configs['recommended-type-checked'],
    // Plugin is registered globally above - redeclaring it here is a
    // "Cannot redefine plugin" config error.
    plugins: {},
  },
  {
    files: APP_SOURCE_FILES,
    ...reactYouMightNotNeedAnEffect.configs.recommended,
    plugins: {},
  },
  {
    files: ['apps/*/src/**/*.tsx', 'packages/*/**/*.tsx'],
    ...jsxA11y.flatConfigs.recommended,
    plugins: {},
  },
  {
    files: APP_SOURCE_FILES,
    rules: {
      ...reactHooks.configs['recommended-latest'].rules,
      'sonarjs/cognitive-complexity': ['error', 8],
      'sonarjs/no-duplicate-string': ['error', { threshold: 3 }],
      complexity: ['error', 6],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      'max-lines-per-function': [
        'error',
        { max: 45, skipBlankLines: true, skipComments: true },
      ],
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true },
      ],
      'check-file/filename-naming-convention': [
        'error',
        {
          '**/*.tsx': 'PASCAL_CASE',
          '**/*.ts': 'CAMEL_CASE',
        },
        { ignoreMiddleExtensions: true },
      ],
      'no-barrel-files/no-barrel-files': 'error',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@mui/icons-material',
              message:
                'Use direct path imports, e.g. @mui/icons-material/Check - the root import pulls the entire icon pack into the bundle.',
            },
          ],
        },
      ],
    },
  },
  ...careerHubPlugin.configs.recommended,
  numericSuffixAllowlist,
  // Spec/test-file blocks live in eslintSpecRules.ts; tooling zones
  // (scripts, e2e) in eslintToolingRules.ts; shared selectors in
  // eslintShared.ts - all kept verbatim, order preserved.
  ...specRules,
  ...toolingRules,
  {
    files: APP_SOURCE_FILES,
    rules: {
      ...regexp.configs['flat/recommended'].rules,
      'new-with-error/new-with-error': 'error',
      'no-relative-import-paths/no-relative-import-paths': [
        'error',
        { allowSameFolder: true, allowedDepth: 2, prefix: '@' },
      ],
    },
  },
  // Agent-oriented rule blocks (core hygiene, llm-core, ai-guard, agentlint,
  // and the consolidated no-restricted-syntax selectors) live in
  // eslintAgentRules.ts. They must stay BEFORE specSyntaxRules: the syntax
  // rule is replaced per file, not merged, so spec blocks re-declare their
  // own selector lists.
  ...agentRules,
  // specSyntaxRules must stay last among the no-restricted-syntax blocks:
  // the rule is replaced per file, not merged.
  ...specSyntaxRules,
  {
    files: ['apps/*/src/i18n/locales/*.ts'],
    rules: { 'check-file/filename-naming-convention': 'off' },
  },
  {
    files: ['apps/*/src/main.tsx'],
    rules: { 'check-file/filename-naming-convention': 'off' },
  },
  {
    // Package entry points are the package's public API surface - re-export
    // barrels are the intended pattern there, unlike inside app source.
    files: ['packages/*/**/index.ts'],
    rules: { 'no-barrel-files/no-barrel-files': 'off' },
  },
  {
    // .cjs files are CommonJS by definition - require() is the module system,
    // not an import-style violation.
    files: ['**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  // ESLint does not read .gitignore - without this it lints gitignored tool
  // output (.memlab/, .lighthouseci/, dist artifacts) that are not source.
  // No tracked file is gitignored, so this narrows coverage to the working
  // tree's real contents. gitignoreResolution anchors each file's patterns
  // at its own directory (nested ignores).
  ...includeIgnoreFile(
    [
      path.join(import.meta.dirname, '.gitignore'),
      path.join(import.meta.dirname, 'apps', 'almost-apply', '.gitignore'),
    ],
    { gitignoreResolution: true, name: 'gitignore' },
  ),
  globalIgnores([
    '**/dist/**',
    '**/build/**',
    '**/.vercel/**',
    '**/.stryker-tmp/**',
    '**/coverage/**',
    // Generated MSW worker - not hand-written source.
    'apps/*/public/**',
    // WXT-generated dirs - not hand-written source.
    'apps/almost-apply/.output/**',
    'apps/almost-apply/.wxt/**',
    // Generated from the backend OpenAPI spec - do not hand-edit.
    'apps/job-tracker/src/services/api/generated/**',
    // Husky internals are gitignored generated files, not source.
    '**/.husky/_/**',
    // Playwright output dirs - gitignored artifacts, not source. ESLint does
    // not read .gitignore, so they must be ignored explicitly or `npm run
    // lint` fails on minified report bundles after any e2e run.
    '**/playwright-report/**',
    '**/test-results/**',
  ]),
]);

export default eslintConfig;
