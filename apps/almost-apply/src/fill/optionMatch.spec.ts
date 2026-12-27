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
});
