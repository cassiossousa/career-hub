import type { Locale, Translation } from '../types/i18n';
import { dictionary as en } from './locales/en';
import { dictionary as ptBR } from './locales/pt-BR';

export function getDictionary(locale: Locale): Translation {
  switch (locale) {
    case 'pt-BR':
      return ptBR;
    default:
      return en;
  }
}
