import { getDictionary } from '../../i18n/dictionaries';
import type { GithubProject, SiteDocument } from '../../types/portfolioSite';
import type { WorkRole } from '../portfolio/siteMappers';
import {
  buildPortfolioResumePdfLabels,
  toPortfolioResumePdfDocument,
} from './resumeDocument';

const messages = getDictionary('en');

const siteDocument: SiteDocument = {
  basics: {
    fullName: 'Fixture Person',
    headline: 'Fixture Headline',
    subtitle: 'Fixture Subtitle',
    links: [
      { kind: 'github', url: 'https://github.com/fixture', label: 'GitHub' },
      { kind: 'linkedin', url: 'https://linkedin.com/in/fixture' },
    ],
  },
  summary: 'Fixture summary.',
  summarySkills: [],
  experience: [],
  skillGroups: [],
  languages: [
    {
      language: 'english',
      proficiency: 'Fluent',
      name: 'English',
      proficiencyLabel: 'Fluent',
    },
  ],
};

const roles: WorkRole[] = [
  {
    company: 'Example Inc.',
    title: 'Frontend Engineer',
    location: 'Remote',
    period: 'Jan 2022 - Present',
    bullets: [
      {
        line: 'Built accessible interfaces',
        skills: [{ category: 'frontend', name: 'React' }],
      },
    ],
  },
];

function project(overrides: Partial<GithubProject>): GithubProject {
  return {
    slug: 'example',
    title: 'Example project',
    description: '',
    repoUrl: 'https://github.com/example/example',
    technologies: [],
    summary: [],
    highlights: [],
    topics: ['resume'],
    featured: true,
    ...overrides,
  };
}

describe('toPortfolioResumePdfDocument', () => {
  it('maps the site document into the shared resume document contract', () => {
    const document = toPortfolioResumePdfDocument({
      document: siteDocument,
      roles,
      projects: [
        project({
          title: 'Resume project',
          technologies: ['React', 'TypeScript'],
          repoUrl: 'https://github.com/example/resume',
          demoUrl: 'https://example.com/demo',
          highlights: ['Shipped the public resume page'],
        }),
        project({
          slug: 'other',
          title: 'Other project',
          topics: ['blog'],
          technologies: ['Django'],
        }),
      ],
      messages,
    });

    expect(document.schemaVersion).toBe(1);
    expect(document.basics.fullName).toBe('Fixture Person');
    expect(document.basics.headline).toBe('Fixture Headline');
    expect(document.basics.subtitle).toBe('Fixture Subtitle');
    expect(document.basics.links).toEqual([
      { label: 'GitHub', url: 'https://github.com/fixture' },
      {
        label: 'https://linkedin.com/in/fixture',
        url: 'https://linkedin.com/in/fixture',
      },
    ]);
    expect(document.summary).toBe('Fixture summary.');
    expect(document.experience?.[0]).toEqual({
      company: 'Example Inc.',
      role: 'Frontend Engineer',
      location: 'Remote',
      period: 'Jan 2022 - Present',
      bullets: ['Built accessible interfaces'],
    });
    expect(document.projects).toEqual([
      {
        title: 'Resume project',
        technologies: ['React', 'TypeScript'],
        repoUrl: 'https://github.com/example/resume',
        demoUrl: 'https://example.com/demo',
        highlights: ['Shipped the public resume page'],
      },
    ]);
    expect(
      document.skillGroups?.find(
        (group) => group.category === messages.skills.frontend,
      )?.items,
    ).toEqual(expect.arrayContaining(['React', 'TypeScript']));
    expect(
      document.skillGroups?.find(
        (group) => group.category === messages.skills.backend,
      )?.items,
    ).toContain('Django');
    expect(document.languages).toEqual([
      { name: 'English', proficiency: 'Fluent' },
    ]);
  });

  it('falls back to the first three summary items when highlights are absent', () => {
    const document = toPortfolioResumePdfDocument({
      document: siteDocument,
      roles: [],
      projects: [
        project({
          summary: ['One', 'Two', 'Three', 'Four'],
        }),
      ],
      messages,
    });

    expect(document.projects?.[0]?.highlights).toEqual(['One', 'Two', 'Three']);
  });
});

describe('buildPortfolioResumePdfLabels', () => {
  it('localizes every resume section label', () => {
    expect(buildPortfolioResumePdfLabels(getDictionary('pt-BR'))).toEqual({
      summary: 'Resumo Profissional',
      experience: 'Experiência Profissional',
      projects: 'Projetos',
      skillGroups: 'Competências Técnicas',
      education: 'Formação',
      certifications: 'Certificações',
      languages: 'Idiomas',
      repository: 'GitHub',
      demo: 'Demonstração',
    });
  });
});
