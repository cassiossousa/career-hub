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
