import { dictionary as en } from '../../i18n/locales/en';
import type {
  SiteDocument,
  SiteExperienceEntry,
} from '../../types/portfolioSite';
import {
  mapSiteExperienceToRoles,
  sortRolesByStart,
  type WorkRole,
} from './siteMappers';

const baseDocument: SiteDocument = {
  basics: {
    fullName: 'Fixture Person',
    links: [],
  },
  summary: '',
  summarySkills: [],
  experience: [],
  skillGroups: [],
  languages: [],
};

function documentWith(experience: SiteDocument['experience']): SiteDocument {
  return { ...baseDocument, experience };
}

function experienceEntry(
  overrides: Partial<SiteExperienceEntry>,
): SiteExperienceEntry {
  return {
    company: 'Acme',
    role: 'Engineer',
    start: '2020-01',
    bullets: [],
    ...overrides,
  };
}

function firstRole(entry: SiteExperienceEntry): WorkRole {
  const role = mapSiteExperienceToRoles(documentWith([entry]), en, 'en')[0];
  if (role === undefined) throw new Error('expected one role');
  return role;
}

function periodOf(entry: SiteExperienceEntry): string {
  return firstRole(entry).period;
}

const undated = (company: string): WorkRole => ({
  company,
  title: 'Dev',
  period: 'undated',
  bullets: [],
});

describe('mapSiteExperienceToRoles', () => {
  it('maps entries newest fields into roles with resolved bullet skills', () => {
    const role = firstRole(
      experienceEntry({
        location: 'Remote',
        start: '2022-06',
        present: true,
        bullets: [
          { text: 'Built things', skills: ['TypeScript', 'Cursor'] },
          { text: 'No skills', skills: [] },
        ],
      }),
    );

    expect(role.company).toBe('Acme');
    expect(role.title).toBe('Engineer');
    expect(role.location).toBe('Remote');
    expect(role.period).toBe('Jun 2022 - Present');
    expect(role.bullets[0]?.line).toBe('Built things');
    expect(role.bullets[0]?.skills).toEqual([
      { category: 'frontend', name: 'TypeScript' },
      { category: 'aiTools', name: 'Cursor' },
    ]);
  });

  it('warns and drops bullet skills outside the catalog', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const role = firstRole(
        experienceEntry({
          start: '2024-01',
          bullets: [{ text: 'x', skills: ['NotARealSkill', 'Vite'] }],
        }),
      );

      expect(role.bullets[0]?.skills).toEqual([
        { category: 'frontend', name: 'Vite' },
      ]);
      expect(warn).toHaveBeenCalledWith(
        'Unknown skill "NotARealSkill" in portfolio site content',
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('dedupes bullet skills that canonicalize to the same name', () => {
    const role = firstRole(
      experienceEntry({
        start: '2024-01',
        bullets: [{ text: 'x', skills: ['Tailwind CSS', 'Tailwind'] }],
      }),
    );

    expect(role.bullets[0]?.skills).toEqual([
      { category: 'frontend', name: 'Tailwind' },
    ]);
  });
});

describe('mapSiteExperienceToRoles periods', () => {
  it('formats closed date ranges in the requested locale', () => {
    expect(
      periodOf(experienceEntry({ start: '2019-06', end: '2021-02' })),
    ).toBe('Jun 2019 - Feb 2021');
  });

  it('treats a missing end date as open-ended even without the present flag', () => {
    expect(periodOf(experienceEntry({ start: '2024-01' }))).toBe(
      'Jan 2024 - Present',
    );
  });

  it('returns the raw start string when it is not a YYYY-MM date', () => {
    expect(periodOf(experienceEntry({ start: 'early days' }))).toBe(
      'early days',
    );
  });

  it('keeps an unparseable end date verbatim in the period', () => {
    expect(periodOf(experienceEntry({ start: '2020-01', end: 'soon' }))).toBe(
      'Jan 2020 - soon',
    );
  });

  it('rejects date strings with extra leading or trailing characters', () => {
    expect(periodOf(experienceEntry({ start: '12020-01' }))).toBe('12020-01');
    expect(periodOf(experienceEntry({ start: '2020-01-15' }))).toBe(
      '2020-01-15',
    );
  });

  it('prefers Present over a closed end date when the flag is set', () => {
    expect(
      periodOf(
        experienceEntry({ start: '2020-01', end: '2021-06', present: true }),
      ),
    ).toBe('Jan 2020 - Present');
  });
});

describe('sortRolesByStart', () => {
  it('orders roles by start month descending', () => {
    const roles = mapSiteExperienceToRoles(
      documentWith([
        experienceEntry({
          company: 'Old',
          start: '2018-01',
          end: '2020-01',
        }),
        experienceEntry({
          company: 'New',
          start: '2022-01',
          present: true,
        }),
      ]),
      en,
      'en',
    );

    expect(sortRolesByStart(roles).map((role) => role.company)).toEqual([
      'New',
      'Old',
    ]);
  });

  it('sorts roles without a parseable start after dated roles', () => {
    const dated: WorkRole = {
      company: 'Dated',
      title: 'Dev',
      start: '2020-01',
      period: 'Jan 2020 - Present',
      bullets: [],
    };

    expect(
      sortRolesByStart([undated('First'), dated, undated('Second')]).map(
        (role) => role.company,
      ),
    ).toEqual(['Dated', 'First', 'Second']);
  });

  it('sorts roles with unparseable start dates after dated roles', () => {
    const roles: WorkRole[] = [
      {
        company: 'Garbage',
        title: 'Dev',
        start: 'not-a-date',
        period: 'x',
        bullets: [],
      },
      {
        company: 'Dated',
        title: 'Dev',
        start: '2020-01',
        period: 'x',
        bullets: [],
      },
    ];

    expect(sortRolesByStart(roles).map((role) => role.company)).toEqual([
      'Dated',
      'Garbage',
    ]);
  });
});
