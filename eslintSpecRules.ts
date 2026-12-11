// Spec/test-file rule blocks for the ESLint flat config - split from
// eslint.config.ts for the 240-line module cap. Imported and spread into
// the config array there.
import jest from 'eslint-plugin-jest';
import testingLibrary from 'eslint-plugin-testing-library';
import { BANNED_FIELD_WRAPPER_SELECTOR, STORAGE_MESSAGE } from './eslintShared';

// jest/no-disabled-tests intentionally allows *.todo; ban it here so
// skip/todo/fixme coverage stays uniform across Jest, Playwright, and
// node:test surfaces.
const TEST_TODO_BANS = ['test', 'it', 'describe', 'suite'].map((fn) => ({
  selector: `CallExpression[callee.object.name='${fn}'][callee.property.name='todo']`,
  message: `\`${fn}.todo\` is banned - write the test or delete the placeholder.`,
}));

const PATTERN_BAN_MESSAGE =
  "Don't re-declare parsing/business-rule patterns in tests - import the constant from source.";
const DEFAULT_EXPORT_BAN_MESSAGE =
  'Default exports are banned - use a named export so imports are greppable and refactor-safe.';

// no-restricted-syntax is replaced, not merged, across matching blocks -
// every spec/e2e block re-declares this shared tail so a file matched by
// several blocks keeps the full ban set.
const TEST_SYNTAX_BANS = [
  {
    selector: 'VariableDeclarator > Literal[regex]',
    message: PATTERN_BAN_MESSAGE,
  },
  {
    selector: 'VariableDeclarator > NewExpression[callee.name="RegExp"]',
    message: PATTERN_BAN_MESSAGE,
  },
  BANNED_FIELD_WRAPPER_SELECTOR,
  {
    // Default exports are banned repo-wide (named-export-only style).
    selector: 'ExportDefaultDeclaration',
    message: DEFAULT_EXPORT_BAN_MESSAGE,
  },
  ...TEST_TODO_BANS,
];

export const specRules = [
  {
    // Spec calibration, not exemption: the rules stay on but thresholds are
    // relaxed for test ergonomics - arrange/act/assert callbacks run longer
    // and fixture literals repeat intentionally rather than being abstracted.
    // Same direction mainstream presets take (@vllnt/eslint-config and
    // theodrosyimer/eslint-config relax these rules for *.test/*.spec;
    // SonarSource/eslint-plugin-sonarjs#176 documents that test literals
    // should not be abstracted). Complexity rules keep production thresholds.
    files: ['**/*.spec.ts', '**/*.spec.tsx'],
    rules: {
      'max-lines-per-function': [
        'error',
        { max: 120, skipBlankLines: true, skipComments: true },
      ],
      'sonarjs/no-duplicate-string': ['error', { threshold: 5 }],
    },
  },
  {
    files: [
      'apps/*/src/**/*.spec.ts',
      'apps/*/src/**/*.spec.tsx',
      'apps/*/src/test/**/*.ts',
    ],
    ...jest.configs['flat/recommended'],
    plugins: {},
  },
  {
    // Testing Library discipline on unit specs only - e2e specs drive a real
    // browser via Playwright and must not be held to RTL query rules.
    files: [
      'apps/*/src/**/*.spec.ts',
      'apps/*/src/**/*.spec.tsx',
      'apps/*/src/test/**/*.ts',
      'packages/*/**/*.spec.ts',
      'packages/*/**/*.spec.tsx',
    ],
    ignores: ['apps/*/e2e/**', '**/.stryker-tmp/**'],
    ...testingLibrary.configs['flat/react'],
    rules: {
      // Specs legitimately assert on DOM surfaces RTL queries can't express:
      // MUI-internal class hooks, portaled dialogs/forms, the iframe print
      // preview's contentDocument, and drag-drop column traversal. The
      // high-signal rules (prefer-screen-queries, no-container,
      // no-await-sync-events, render-result-naming) stay enabled.
      'testing-library/no-node-access': 'off',
    },
    plugins: {},
  },
  {
    files: ['apps/*/src/**/*.spec.ts', 'apps/*/src/**/*.spec.tsx'],
    rules: {
      'jest/no-disabled-tests': 'error',
      'jest/no-focused-tests': 'error',
      'jest/expect-expect': [
        'error',
        {
          assertFunctionNames: [
            'expect',
            'expectContrast',
            'expectChipLabelContrast',
            'expectNotFoundError',
            'expectStandardEntry',
            'expectErrorWithRetry',
            'expectJobTitlesRendered',
            'expectApiErrorCode',
            'expectQueryError',
            'expectContentViolation',
            'expectNoA11yViolations',
            'waitForQuerySuccess',
            'saveAndExpectSuccess',
            'renderJobListLoaded',
            'expectDoneFillReport',
            'expectBlockedFillReport',
            'expectFieldValue',
            'expectBoundedFillInert',
            'expectSingleDoneReport',
            'expectReportFilledKeys',
            'fc.assert',
          ],
        },
      ],
      'jest/no-conditional-expect': 'error',
      'jest/valid-expect': 'error',
    },
  },
  {
    // Package specs run Jest but sit outside apps/*/src - same disabled and
    // focused-test bans without the app-only expect/assert rules.
    files: ['packages/*/**/*.spec.ts', 'packages/*/**/*.spec.tsx'],
    rules: {
      'jest/no-disabled-tests': 'error',
      'jest/no-focused-tests': 'error',
    },
  },
  {
    // Anti-test-theater gate (plugin >=0.0.6): error severity straight
    // from recommended. e2e specs drive a real browser - Playwright
    // locators/assertions are the behavior check there, so the Jest-
    // shaped rules stay off. wxt/browser is almost-apply's real browser
    // boundary, not an internal module.
    files: ['**/*.spec.*', '**/*.test.*'],
    ignores: ['apps/*/e2e/**', '**/.stryker-tmp/**'],
    rules: {
      '@cassioss/no-weak-assertions': 'error',
      '@cassioss/no-internal-module-mocks': [
        'error',
        { allow: ['wxt/browser'] },
      ],
    },
  },
  {
    // The plugin's recommended block still marks e2e specs 'error' - turn
    // both rules fully off there rather than relying on the warn block's
    // ignores, which only narrow that block.
    files: ['apps/*/e2e/**/*.spec.*', 'apps/*/e2e/**/*.test.*'],
    rules: {
      '@cassioss/no-weak-assertions': 'off',
      '@cassioss/no-internal-module-mocks': 'off',
    },
  },
];

// Split in two: specSyntaxRules must stay AFTER the storage
// no-restricted-syntax block in eslint.config.ts - the rule is replaced,
// not merged, so ordering decides which selectors a src spec ends up with.
export const specSyntaxRules = [
  {
    // Specs and e2e must not re-declare production parsing/business-rule
    // patterns - import the constant from source instead (AGENTS.md section 2).
    files: ['**/*.spec.ts', '**/*.spec.tsx', 'apps/*/e2e/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...TEST_SYNTAX_BANS],
    },
  },
  {
    // src specs additionally keep the Web Storage ban. no-restricted-syntax
    // is replaced, not merged, for files matched by multiple blocks, so the
    // selectors are re-declared here alongside the pattern ban.
    files: ['apps/*/src/**/*.spec.ts', 'apps/*/src/**/*.spec.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.name='localStorage'], MemberExpression[object.name='sessionStorage']",
          message: STORAGE_MESSAGE,
        },
        {
          selector:
            "MemberExpression[property.name='localStorage'], MemberExpression[property.name='sessionStorage']",
          message: STORAGE_MESSAGE,
        },
        ...TEST_SYNTAX_BANS,
      ],
    },
  },
  {
    // The storage spec must touch raw Web Storage to simulate disabled/quota
    // storage - that failure path is untestable through the wrapper itself.
    files: ['apps/*/src/app/storage.spec.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
];
