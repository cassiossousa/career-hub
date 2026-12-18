import { resolveContentTokens, yearsOfExperience } from './contentTokens';

const NOW_2026_12_18 = new Date(Date.UTC(2026, 11, 18));

describe('yearsOfExperience', () => {
  it('counts full years since the career start date', () => {
    expect(yearsOfExperience(NOW_2026_12_18)).toBe(11);
  });

  it('does not count the anniversary until December 15', () => {
    expect(yearsOfExperience(new Date(Date.UTC(2026, 11, 14)))).toBe(10);
    expect(yearsOfExperience(new Date(Date.UTC(2026, 11, 15)))).toBe(11);
  });

  it('counts zero on the start date and clamps before it', () => {
    expect(yearsOfExperience(new Date(Date.UTC(2015, 11, 15)))).toBe(0);
    expect(yearsOfExperience(new Date(Date.UTC(2015, 11, 14)))).toBe(0);
  });
});

describe('resolveContentTokens', () => {
  it('replaces every token occurrence inside nested strings', () => {
    const doc = {
      summary: 'Engineer with {{dev_years}}+ years at {{dev_years}} companies',
      basics: { headline: '{{dev_years}} years strong' },
      experience: [
        { bullets: [{ text: 'Led a team for {{dev_years}} years' }] },
      ],
      count: 3,
      present: true,
      nothing: null,
    };

    const resolved = resolveContentTokens(doc, NOW_2026_12_18);

    expect(resolved.summary).toBe('Engineer with 11+ years at 11 companies');
    expect(resolved.basics.headline).toBe('11 years strong');
    expect(resolved.experience[0]?.bullets[0]?.text).toBe(
      'Led a team for 11 years',
    );
    expect(resolved.count).toBe(3);
    expect(resolved.present).toBe(true);
    expect(resolved.nothing).toBeNull();
  });

  it('leaves documents without the token untouched', () => {
    const doc = { summary: 'No tokens here', nested: { text: 'plain' } };

    expect(resolveContentTokens(doc, NOW_2026_12_18)).toEqual(doc);
  });

  it('passes non-plain objects through unchanged', () => {
    const when = new Date(Date.UTC(2020, 0, 1));

    const resolved = resolveContentTokens({ when }, NOW_2026_12_18);

    expect(resolved.when).toBe(when);
  });
});
