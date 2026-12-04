import { defineMessages, type Translation } from '../types/i18n';
import type { Locale } from '../types/locale';
import { dictionary as en } from './locales/en';
import { dictionary as ptBR } from './locales/pt-BR';

const dictionaries: Record<Locale, Translation> = {
  en: defineMessages(en),
  'pt-BR': defineMessages(ptBR),
};

export function getDictionary(locale: Locale): Translation {
  return dictionaries[locale];
}
