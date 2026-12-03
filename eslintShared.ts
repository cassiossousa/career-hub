// Shared constants for the ESLint flat-config fragments. Kept separate so
// eslint.config.ts stays under the 240-line module cap.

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
