import type { PluralMessage } from '@career-hub/i18n';

// Widens a plural leaf to PluralMessage so pt-BR keeps CLDR-category freedom
// instead of inheriting en's literal category keys.
export function plural(message: PluralMessage): PluralMessage {
  return message;
}
