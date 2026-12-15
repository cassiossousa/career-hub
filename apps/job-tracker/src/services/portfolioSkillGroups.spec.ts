import { SEED_SKILL_GROUP_NAMES } from '../mocks/seeds/seedSkills';
import { derivePortfolioSkillGroups } from './portfolioSkillGroups';
import { makeSkill } from './skillSpecFixture';
import type { ExperienceEntry, ProjectEntry } from './types/portfolio';

const DATA_GROUP = 'data-engineering';

const GROUP_ORDER = SEED_SKILL_GROUP_NAMES;
const catalog = [
  makeSkill({ id: 1, name: 'React', group: 'frontend' }),
  makeSkill({ id: 2, name: 'TypeScript', group: 'frontend' }),
  makeSkill({ id: 3, name: 'Node.js', group: 'backend' }),
  makeSkill({ id: 4, name: 'PostgreSQL', group: 'databases' }),
];

describe('derivePortfolioSkillGroups grouping behavior', () => {
  it('groups cataloged bullet and project tags by category', () => {
    const experience: ExperienceEntry[] = [
      {
        company: 'Acme',
        role: 'Engineer',
        start: '2020-01',
        bullets: [
          { text: 'Built the app', skills: ['react', 'TypeScript', 'Vue'] },
          { text: 'Shipped the API', skills: ['React', 'PostgreSQL'] },
        ],
      },
    ];
    const projects: ProjectEntry[] = [
      {
        slug: 'api',
        title: 'API',
        summary: 'Backend service',
        technologies: ['node.js', 'TypeScript'],
      },
    ];

    expect(
      derivePortfolioSkillGroups(
        { experience, projects },
        catalog,
        GROUP_ORDER,
      ),
    ).toEqual([
      { category: 'frontend', items: ['React', 'TypeScript'] },
      { category: 'backend', items: ['Node.js'] },
      { category: 'databases', items: ['PostgreSQL'] },
    ]);
  });

  it('includes summary skills alongside bullet and project tags', () => {
    const result = derivePortfolioSkillGroups(
      {
        summarySkills: ['postgresql', 'Vue'],
        experience: [
          {
            company: 'Acme',
            role: 'Engineer',
            start: '2020-01',
            bullets: [{ text: 'Built the app', skills: ['React'] }],
          },
        ],
      },
      catalog,
      GROUP_ORDER,
    );
    expect(result).toEqual([
      { category: 'frontend', items: ['React'] },
      { category: 'databases', items: ['PostgreSQL'] },
    ]);
  });
});

describe('derivePortfolioSkillGroups ordering', () => {
  it('breaks group-order ties alphabetically by category', () => {
    const unorderedCatalog = [
      makeSkill({ id: 10, name: 'Zeta', group: 'zzz-group' }),
      makeSkill({ id: 11, name: 'Alpha', group: 'aaa-group' }),
    ];
    const result = derivePortfolioSkillGroups(
      {
        experience: [
          {
            company: 'Acme',
            role: 'Engineer',
            start: '2020-01',
            bullets: [{ text: 'Did things', skills: ['Zeta', 'Alpha'] }],
          },
        ],
      },
      unorderedCatalog,
      [],
    );
    expect(result.map((group) => group.category)).toEqual([
      'aaa-group',
      'zzz-group',
    ]);
  });

  it('sorts items within a group by normalized name, not tag order', () => {
    const result = derivePortfolioSkillGroups(
      {
        experience: [
          {
            company: 'Acme',
            role: 'Engineer',
            start: '2020-01',
            bullets: [{ text: 'Did things', skills: ['TypeScript', 'React'] }],
          },
        ],
      },
      catalog,
      GROUP_ORDER,
    );
    expect(result).toEqual([
      { category: 'frontend', items: ['React', 'TypeScript'] },
    ]);
  });

  it('orders groups by the catalog order and unknown groups last', () => {
    const customCatalog = [
      makeSkill({ id: 5, name: 'dbt', group: DATA_GROUP }),
      makeSkill({ id: 1, name: 'React', group: 'frontend' }),
    ];
    const result = derivePortfolioSkillGroups(
      {
        experience: [
          {
            company: 'Acme',
            role: 'Engineer',
            start: '2020-01',
            bullets: [{ text: 'Did things', skills: ['dbt', 'React'] }],
          },
        ],
      },
      customCatalog,
      ['frontend', 'backend'],
    );
    expect(result.map((group) => group.category)).toEqual([
      'frontend',
      DATA_GROUP,
    ]);
  });
});

describe('derivePortfolioSkillGroups edge cases', () => {
  it('returns no groups for empty content or unmatched tags', () => {
    expect(derivePortfolioSkillGroups({}, [], [])).toEqual([]);
    expect(
      derivePortfolioSkillGroups(
        {
          experience: [
            {
              company: 'Acme',
              role: 'Engineer',
              start: '2020-01',
              bullets: [{ text: 'Did things', skills: ['Vue', '  '] }],
            },
          ],
        },
        catalog,
        GROUP_ORDER,
      ),
    ).toEqual([]);
  });

  it('handles null and undefined arrays in content', () => {
    const result = derivePortfolioSkillGroups(
      {
        summarySkills: undefined,
        experience: undefined,
        projects: undefined,
      },
      catalog,
      GROUP_ORDER,
    );
    expect(result).toEqual([]);
  });

  it('handles null items in experience bullets', () => {
    const result = derivePortfolioSkillGroups(
      {
        experience: [
          {
            company: 'Acme',
            role: 'Engineer',
            start: '2020-01',
            bullets: [{ text: 'Built the app', skills: undefined }],
          },
        ],
      },
      catalog,
      GROUP_ORDER,
    );
    expect(result).toEqual([]);
  });

  it('handles null technologies in projects', () => {
    const result = derivePortfolioSkillGroups(
      {
        projects: [
          {
            slug: 'api',
            title: 'API',
            summary: 'Backend service',
            technologies: undefined,
          },
        ],
      },
      catalog,
      GROUP_ORDER,
    );
    expect(result).toEqual([]);
  });

  it('ignores fallback-array placeholders when a source list is absent', () => {
    const placeholderCatalog = [
      makeSkill({ id: 20, name: 'Stryker was here', group: 'frontend' }),
    ];
    const result = derivePortfolioSkillGroups(
      { summarySkills: undefined, experience: undefined, projects: undefined },
      placeholderCatalog,
      GROUP_ORDER,
    );
    expect(result).toEqual([]);
  });

  it('handles null items in skill groups', () => {
    const result = derivePortfolioSkillGroups(
      {
        skillGroups: [
          {
            category: 'frontend',
            items: undefined,
          },
        ],
      } as never,
      catalog,
      GROUP_ORDER,
    );
    expect(result).toEqual([]);
  });
});
