import type { UiLocale } from './CreateTranslationProvider';

export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export interface PluralMessage {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

const rulesByLocale = new Map<UiLocale, Intl.PluralRules>();

function pluralRules(locale: UiLocale): Intl.PluralRules {
  let rules = rulesByLocale.get(locale);
  if (rules === undefined) {
    rules = new Intl.PluralRules(locale);
    rulesByLocale.set(locale, rules);
  }
  return rules;
}

export function pluralCategory(
  locale: UiLocale,
  count: number,
): PluralCategory {
  return pluralRules(locale).select(count);
}

export function resolvePlural(
  message: PluralMessage,
  count: number,
  locale: UiLocale,
): string {
  // i18next-style zero override: an explicit `zero` form wins for count=0
  // even in locales whose CLDR rules have no zero category.
  if (count === 0 && message.zero !== undefined) return message.zero;
  return message[pluralCategory(locale, count)] ?? message.other;
}
