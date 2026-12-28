import { bestOptionIndex } from './optionMatch';

describe('bestOptionIndex', () => {
  it('matches a pt answer to a pt-BR option list by shared token', () => {
    const options = [
      'Cisgênero',
      'Transgênero',
      'Não binário',
      'Prefiro não declarar',
    ];
    expect(bestOptionIndex(options, 'Homem cis')).toBe(0);
    expect(bestOptionIndex(options, 'Mulher cis')).toBe(0);
  });

  it('maps pt gender words onto en option lists', () => {
    const options = ['Man', 'Woman', 'Non-binary', 'Prefer not to say'];
    expect(bestOptionIndex(options, 'Homem cis')).toBe(0);
    expect(bestOptionIndex(options, 'Mulher cis')).toBe(1);
  });

  it('returns -1 when the top score is tied', () => {
    expect(bestOptionIndex(['Cisgênero', 'Cisgender'], 'cis')).toBe(-1);
  });

  it('returns -1 when nothing matches', () => {
    expect(bestOptionIndex(['Alpha', 'Beta'], 'gamma')).toBe(-1);
    expect(bestOptionIndex([], 'anything')).toBe(-1);
  });

  it('does not match man inside woman', () => {
    expect(bestOptionIndex(['Woman', 'Man'], 'homem')).toBe(1);
  });

  it.each([
    ['homem', 'Man'],
    ['masculino', 'Man'],
    ['man', 'Masculino'],
    ['male', 'Homem'],
    ['mulher', 'Woman'],
    ['feminino', 'Woman'],
    ['woman', 'Mulher'],
    ['female', 'Feminino'],
  ])('alias %s reaches option %s', (wanted, option) => {
    expect(bestOptionIndex([option], wanted)).toBe(0);
  });

  it.each([
    ['homem', 'Woman'],
    ['masculino', 'Woman'],
    ['man', 'Mulher'],
    ['male', 'Mulher'],
    ['mulher', 'Man'],
    ['feminino', 'Man'],
    ['woman', 'Man'],
    ['female', 'Man'],
  ])('alias %s does not leak onto %s', (wanted, option) => {
    expect(bestOptionIndex([option], wanted)).toBe(-1);
  });

  it('ignores wanted tokens shorter than the minimum length', () => {
    expect(bestOptionIndex(['Abc'], 'a')).toBe(-1);
  });

  it('strips accents from option text before tokenizing', () => {
    expect(bestOptionIndex(['São Paulo'], 'sao')).toBe(0);
  });

  it('does not treat a missing alias as a wildcard match', () => {
    expect(bestOptionIndex(['Stryker'], 'qqq')).toBe(-1);
  });

  it('matches when any option token hits, not only when all do', () => {
    expect(bestOptionIndex(['Cisgenero foo'], 'homem cis')).toBe(0);
  });
});
