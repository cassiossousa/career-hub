import { normalize } from './textNormalize';

describe('normalize', () => {
  it('lowercases and strips accents', () => {
    expect(normalize('São Paulo')).toBe('saopaulo');
  });

  it('drops everything outside a-z0-9', () => {
    expect(normalize('E-mail: foo+bar@x.com!')).toBe('emailfoobarxcom');
  });

  it('collapses separators and punctuation runs', () => {
    expect(normalize('full-name / skill_name')).toBe('fullnameskillname');
  });

  it('returns empty string for symbol-only input', () => {
    expect(normalize('!!!')).toBe('');
  });
});
