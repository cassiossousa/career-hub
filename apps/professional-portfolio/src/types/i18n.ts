import type { dictionary as enDictionary } from '../i18n/locales/en';

export const LOCALES = ['en', 'pt-BR'] as const;

export type Locale = (typeof LOCALES)[number];

export type Translation = typeof enDictionary;
