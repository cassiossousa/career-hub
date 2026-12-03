import { pluralCategory, resolvePlural } from './plural';

describe('pluralCategory', () => {
  it('selects English one/other by count', () => {
    expect(pluralCategory('en', 1)).toBe('one');
    expect(pluralCategory('en', 0)).toBe('other');
    expect(pluralCategory('en', 2)).toBe('other');
  });

  it('selects pt-BR categories per CLDR rules', () => {
    expect(pluralCategory('pt-BR', 1)).toBe('one');
    expect(pluralCategory('pt-BR', 2)).toBe('other');
  });
});

const ONE_THING = '{count} thing';
const THINGS = '{count} things';

describe('resolvePlural', () => {
  const message = {
    one: ONE_THING,
    other: THINGS,
  };

  it('picks the matching category', () => {
    expect(resolvePlural(message, 1, 'en')).toBe(ONE_THING);
    expect(resolvePlural(message, 3, 'en')).toBe(THINGS);
  });

  it('falls back to other when the category is absent', () => {
    expect(resolvePlural({ other: 'only' }, 1, 'en')).toBe('only');
  });

  it('ignores categories the locale does not define', () => {
    const partial = { one: 'one', few: 'few', other: 'many' };
    expect(resolvePlural(partial, 1, 'en')).toBe('one');
    expect(resolvePlural(partial, 3, 'en')).toBe('many');
  });

  it('zero override wins for count=0 even without a CLDR zero category', () => {
    const withZero = { zero: 'No things', other: THINGS };
    expect(resolvePlural(withZero, 0, 'en')).toBe('No things');
    expect(resolvePlural(withZero, 2, 'en')).toBe(THINGS);
  });
});
