import { describeLocaleContract } from '@career-hub/i18n/testkit';
import { getDictionary } from './dictionaries';
import { dictionary as en } from './locales/en';
import { dictionary as ptBR } from './locales/pt-BR';

describeLocaleContract(en, ptBR);

// AI-typography giveaways banned from portfolio-facing text: dash
// codepoints U+2010-U+2015, ellipsis U+2026, curly quotes. Plain "-" only;
// accented letters stay legal for pt-BR copy.
function hasBannedTypography(text: string): boolean {
  for (const char of text) {
    const cp = char.codePointAt(0) ?? 0;
    if (
      (cp >= 0x2010 && cp <= 0x2015) ||
      cp === 0x2026 ||
      (cp >= 0x2018 && cp <= 0x2019) ||
      (cp >= 0x201c && cp <= 0x201d)
    ) {
      return true;
    }
  }
  return false;
}

function* dictionaryStrings(value: unknown, trail = ''): Generator<string> {
  if (typeof value === 'string') {
    yield `${trail}: ${value}`;
    return;
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, item] of Object.entries(value)) {
      yield* dictionaryStrings(item, trail ? `${trail}.${key}` : key);
    }
  }
}

describe('portfolio typography', () => {
  it.each(['en', 'pt-BR'] as const)(
    'has no banned typography in the %s dictionary',
    (locale) => {
      const offenders = [...dictionaryStrings(getDictionary(locale))].filter(
        hasBannedTypography,
      );
      expect(offenders).toEqual([]);
    },
  );
});

describe('getDictionary', () => {
  it('returns the English dictionary for en', () => {
    const dict = getDictionary('en');

    expect(dict.home.name).toBe('Cássio dos Santos Sousa');
    expect(dict.home.title).toBe('Senior Software Engineer');
  });

  it('returns the Portuguese dictionary for pt-BR', () => {
    const dict = getDictionary('pt-BR');

    expect(dict.home.title).toBe('Engenheiro de Software Sênior');
    expect(dict.navigation.switchToEnglish).toBe('Mudar para inglês');
  });

  it('returns distinct dictionaries per locale', () => {
    expect(getDictionary('pt-BR')).not.toBe(getDictionary('en'));
  });
});
