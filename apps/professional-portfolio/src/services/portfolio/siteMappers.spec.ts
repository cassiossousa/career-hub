import en from '../../i18n/locales/en';
import type { SiteDocument } from '../../types/portfolioSite';
import { mapSiteExperienceToRoles, sortRolesByStart } from './siteMappers';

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
    const [role] = roles;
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
});
