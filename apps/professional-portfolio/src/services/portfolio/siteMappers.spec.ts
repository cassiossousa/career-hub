import en from '../../i18n/locales/en';
import type { SiteDocument } from '../../types/portfolioSite';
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

const undated = (company: string): WorkRole => ({
  company,
  title: 'Dev',
  period: 'undated',
  bullets: [],
});

describe('mapSiteExperienceToRoles', () => {
  it('maps entries newest fields into roles with resolved bullet skills', () => {
    const roles = mapSiteExperienceToRoles(
      documentWith([
        {
          company: 'Acme',
          role: 'Engineer',
          location: 'Remote',
          start: '2022-06',
          present: true,
          bullets: [
            { text: 'Built things', skills: ['TypeScript', 'Cursor'] },
            { text: 'No skills', skills: [] },
          ],
        },
      ]),
      en,
      'en',
    );

    expect(roles).toHaveLength(1);
    const role = roles[0];
    if (role === undefined) throw new Error('expected one role');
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

  it('formats closed date ranges in the requested locale', () => {
    const roles = mapSiteExperienceToRoles(
      documentWith([
        {
          company: 'Acme',
          role: 'Engineer',
          start: '2019-06',
          end: '2021-02',
          bullets: [],
        },
      ]),
      en,
      'en',
    );

    expect(roles[0]?.period).toBe('Jun 2019 - Feb 2021');
  });

  it('treats a missing end date as open-ended even without the present flag', () => {
    const roles = mapSiteExperienceToRoles(
      documentWith([
        {
          company: 'Acme',
          role: 'Engineer',
          start: '2024-01',
          bullets: [],
        },
      ]),
      en,
      'en',
    );

    expect(roles[0]?.period).toBe('Jan 2024 - Present');
  });

  it('returns the raw start string when it is not a YYYY-MM date', () => {
    const roles = mapSiteExperienceToRoles(
      documentWith([
        { company: 'Acme', role: 'Engineer', start: 'early days', bullets: [] },
      ]),
      en,
      'en',
    );

    expect(roles[0]?.period).toBe('early days');
  });

  it('keeps an unparseable end date verbatim in the period', () => {
    const roles = mapSiteExperienceToRoles(
      documentWith([
        {
          company: 'Acme',
          role: 'Engineer',
          start: '2020-01',
          end: 'soon',
          bullets: [],
        },
      ]),
      en,
      'en',
    );

    expect(roles[0]?.period).toBe('Jan 2020 - soon');
  });

  it('warns and drops bullet skills outside the catalog', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const roles = mapSiteExperienceToRoles(
        documentWith([
          {
            company: 'Acme',
            role: 'Engineer',
            start: '2024-01',
            bullets: [{ text: 'x', skills: ['NotARealSkill', 'Vite'] }],
          },
        ]),
        en,
        'en',
      );

      expect(roles[0]?.bullets[0]?.skills).toEqual([
        { category: 'frontend', name: 'Vite' },
      ]);
      expect(warn).toHaveBeenCalledWith(
        'Unknown skill "NotARealSkill" in portfolio site content',
      );
    } finally {
      warn.mockRestore();
    }
  });
});

describe('sortRolesByStart', () => {
  it('orders roles by start month descending', () => {
    const roles = mapSiteExperienceToRoles(
      documentWith([
        {
          company: 'Old',
          role: 'Dev',
          start: '2018-01',
          end: '2020-01',
          bullets: [],
        },
        {
          company: 'New',
          role: 'Dev',
          start: '2022-01',
          present: true,
          bullets: [],
        },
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
});
