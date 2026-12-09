// Shared constants for the ESLint flat-config fragments. Kept separate so
// eslint.config.ts stays under the 240-line module cap.
import type { Linter } from 'eslint';

export const STORAGE_MESSAGE =
  'Use storageGetItem/storageSetItem from app/storage - raw Web Storage throws when disabled.';

export const BANNED_FIELD_WRAPPER_SELECTOR = {
  selector:
    "JSXOpeningElement[name.name='RequiredField'], JSXOpeningElement[name.name='NullableField']",
  message:
    'RequiredField/NullableField are banned - use EntryField (required prop, emptyToNull for nullable values) or BoundFields req/nul/num spec flags.',
};

export const APP_SOURCE_FILES = [
  'apps/*/src/**/*.{ts,tsx}',
  'packages/*/**/*.{ts,tsx}',
];

// Grab-bag module dirs/files are banned (AGENTS.md "NO Grab-Bag Modules"):
// name modules after their domain, not their role. Matches repo-internal
// import/re-export sources (relative, `@/` alias, `@career-hub/*`) with a
// utils/helpers/lib/common/shared path segment; package subpaths like
// `pkg/lib/x` are out of scope - we do not own their layout. `testkit` is
// the one sanctioned shared-test layer and is unaffected.
export const GRABBAG_IMPORT_SELECTOR = {
  selector:
    ':matches(ImportDeclaration, ExportAllDeclaration, ExportNamedDeclaration, ImportExpression)[source.value=/^(\\.{1,2}\\/|@\\/|@career-hub\\/)([^\\/]*\\/)*?(utils?|helpers?|lib|common|shared)(\\/|$)/]',
  message:
    'Grab-bag module paths (utils/helpers/lib/common/shared) are banned - name the module after its domain instead.',
};

// Rule overrides for names and contracts this repo does not own: Playwright
// resolves snapshots by spec+platform suffix, Devin reads
// .devin/hooks.v1.json by name, .agents/hills/ files are date/loop-numbered
// by the hill-climb convention, and MUI TypographyVariants keys are fixed
// variant names - renaming any of them breaks the owning tool or API.
// Platform-injected env vars (CI, HOME, npm_execpath, DEVIN_*) are not repo
// configuration and cannot be declared in .env.example. Vendored
// dev-standards gate files are byte-synced from .standards/ - local edits
// fail check-standards-drift, and upstream does not consume this plugin.
export const EXTERNAL_CONTRACT_RULES: Linter.Config[] = [
  {
    files: ['**'],
    rules: {
      '@cassioss/no-filename-number-suffix': [
        'error',
        {
          allow: [
            '.agents/hills/',
            '.devin/hooks.v1.json',
            'apps/professional-portfolio/e2e/visual.spec.ts-snapshots/',
          ],
        },
      ],
    },
  },
  {
    files: ['packages/ui/theme/tokens.ts'],
    rules: {
      '@cassioss/no-number-suffix': [
        'error',
        { allow: ['h1', 'h2', 'h3', 'body1'] },
      ],
    },
  },
  {
    files: ['**'],
    rules: {
      '@cassioss/no-undeclared-env-var': [
        'error',
        {
          allow: [
            'CI',
            'TERM',
            'HOME',
            'USERPROFILE',
            'APPDATA',
            'npm_execpath',
            'DEVIN_PROJECT_DIR',
            'DEVIN_CONTEXT_HOOK',
            'PLAYWRIGHT_BROWSERS_PATH',
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/new-code/**', 'scripts/diff-coverage-fixtures.mjs'],
    rules: { '@cassioss/no-number-suffix': 'off' },
  },
];

// Deletion-oriented rules: unused imports (autofix), dead props, identical
// or duplicated logic, collapsible/redundant control flow, and constant
// conditions. Applied to app/package source only - specs get scoped
// overrides in eslintSpecRules.ts when a rule proves noisy there.
export const PRUNE_RULES: Linter.RulesRecord = {
  'unused-imports/no-unused-imports': 'error',
  '@eslint-react/no-unused-props': 'error',
  'sonarjs/no-identical-functions': 'error',
  'sonarjs/no-duplicated-branches': 'error',
  'sonarjs/no-identical-expressions': 'error',
  'sonarjs/no-identical-conditions': 'error',
  'sonarjs/no-all-duplicated-branches': 'error',
  'sonarjs/no-collapsible-if': 'error',
  'sonarjs/no-redundant-boolean': 'error',
  'sonarjs/no-useless-catch': 'error',
  'sonarjs/no-redundant-jump': 'error',
  'sonarjs/no-useless-increment': 'error',
  'sonarjs/no-redundant-assignments': 'error',
  'sonarjs/useless-string-operation': 'error',
  'sonarjs/redundant-type-aliases': 'error',
  'no-unreachable': 'error',
  'no-useless-return': 'error',
  'no-else-return': 'error',
  'no-constant-binary-expression': 'error',
  'no-constant-condition': ['error', { checkLoops: false }],
};

// Complexity brakes shared by app source and repo tooling scripts - gate
// scripts rot silently without the same limits as app code.
export const COMPLEXITY_BRAKE_RULES: Linter.RulesRecord = {
  'sonarjs/cognitive-complexity': ['error', 8],
  'sonarjs/no-duplicate-string': ['error', { threshold: 3 }],
  complexity: ['error', 6],
  'max-depth': ['error', 3],
  'max-params': ['error', 4],
  'max-lines-per-function': [
    'error',
    { max: 45, skipBlankLines: true, skipComments: true },
  ],
};
