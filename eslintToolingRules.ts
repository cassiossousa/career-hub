// Tooling-zone rule blocks for the ESLint flat config - repo scripts and
// Playwright e2e. Split from eslint.config.ts for the 240-line cap.
import playwright from 'eslint-plugin-playwright';
import { COMPLEXITY_BRAKE_RULES } from './eslintShared';

export const toolingRules = [
  {
    // Repo tooling scripts get the same complexity brakes as app source -
    // gate scripts rot silently without them. sonarjs is registered
    // globally; core rules need no plugins. .spec.mjs files are included
    // on purpose.
    files: ['scripts/**/*.mjs', 'orchestrators/**/*.mjs'],
    rules: COMPLEXITY_BRAKE_RULES,
  },
  {
    // node:test gate specs - Jest/Playwright plugins don't recognize
    // `node:test` imports, so eslint-node-test owns skip/todo enforcement.
    files: ['scripts/**/*.spec.mjs', 'orchestrators/**/*.spec.mjs'],
    rules: {
      'node-test/no-skip-test': 'error',
      'node-test/no-todo-test': 'error',
    },
  },
  {
    files: ['apps/*/e2e/**/*.ts', 'apps/*/playwright.config.ts'],
    ...playwright.configs['flat/recommended'],
    plugins: {},
    rules: {
      'playwright/expect-expect': [
        'error',
        {
          assertFunctionNames: [
            'expectMainLandmarks',
            'expectNoHorizontalOverflow',
            'expectSkipLinkFocusesMain',
            'expectDashboard',
            'expectBlockedFill',
          ],
        },
      ],
      'playwright/no-skipped-test': ['error', { disallowFixme: true }],
    },
  },
];
