import type { ResumePdfDocument } from '@career-hub/ui/components';
import { getDictionary } from '../../i18n/dictionaries';
import type { GithubProject, SiteDocument } from '../../types/portfolioSite';
import type { WorkRole } from '../portfolio/siteMappers';
import {
  buildPortfolioResumePdfLabels,
  toPortfolioResumePdfDocument,
} from './resumeDocument';

const messages = getDictionary('en');
const LINKEDIN_URL = 'https://linkedin.com/in/fixture';

const siteDocument: SiteDocument = {
  basics: {
    fullName: 'Fixture Person',
    headline: 'Fixture Headline',
    subtitle: 'Fixture Subtitle',
    links: [
      { kind: 'github', url: 'https://github.com/fixture', label: 'GitHub' },
      { kind: 'linkedin', url: LINKEDIN_URL },
    ],
  },
  summary: 'Fixture summary.',
  experience: [],
  skillGroups: [
    { category: 'frontend', items: ['React', 'TypeScript'] },
    { category: 'backend', items: ['Django'] },
    { category: 'database-systems', items: ['PostgreSQL'] },
    { category: 'custom-tools', items: ['Gadget'] },
  ],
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
    bullets: ['Built accessible interfaces'],
  },
];

function project(overrides: Partial<GithubProject>): GithubProject {
  return {
    slug: 'example',
    title: 'Example project',
    description: '',
    repoUrl: 'https://github.com/example/example',
    technologies: [],
    skills: [],
    summary: [],
    highlights: [],
    topics: ['resume'],
    featured: true,
    ...overrides,
  };
}

const resumeInputProjects: GithubProject[] = [
  project({
    title: 'Resume project',
    technologies: ['React', 'TypeScript'],
    repoUrl: 'https://github.com/example/resume',
    demoUrl: 'https://example.com/demo',
    highlights: ['Shipped the public resume page'],
  }),
  project({
    slug: 'featured-only',
    title: 'Featured project',
    topics: ['featured'],
    technologies: ['Django'],
  }),
  project({
    slug: 'other',
    title: 'Other project',
    topics: ['blog'],
    technologies: ['Django'],
  }),
];

function buildDocument(
  projects: GithubProject[],
  workRoles: WorkRole[] = roles,
): ResumePdfDocument {
  return toPortfolioResumePdfDocument({
    document: siteDocument,
    roles: workRoles,
    projects,
    messages,
  });
}

function expectBasicsExperienceAndLanguages(document: ResumePdfDocument): void {
  expect(document.basics.fullName).toBe('Fixture Person');
  expect(document.basics.headline).toBe('Fixture Headline');
  expect(document.basics.subtitle).toBe('Fixture Subtitle');
  expect(document.basics.links).toEqual([
    { label: 'GitHub', url: 'https://github.com/fixture' },
    { label: LINKEDIN_URL, url: LINKEDIN_URL },
  ]);
  expect(document.summary).toBe('Fixture summary.');
  expect(document.experience?.[0]).toEqual({
    company: 'Example Inc.',
    role: 'Frontend Engineer',
    location: 'Remote',
    period: 'Jan 2022 - Present',
    bullets: ['Built accessible interfaces'],
  });
  expect(document.languages).toEqual([
    { name: 'English', proficiency: 'Fluent' },
  ]);
}

function expectResumeProjects(document: ResumePdfDocument): void {
  expect(document.projects).toEqual([
    {
      title: 'Resume project',
      technologies: ['React', 'TypeScript'],
      repoUrl: 'https://github.com/example/resume',
      demoUrl: 'https://example.com/demo',
      highlights: ['Shipped the public resume page'],
    },
    {
      title: 'Featured project',
      technologies: ['Django'],
      repoUrl: 'https://github.com/example/example',
      demoUrl: undefined,
      highlights: [],
    },
  ]);
}

function skillGroupItems(
  document: ResumePdfDocument,
  category: string,
): string[] | undefined {
  return document.skillGroups?.find((group) => group.category === category)
    ?.items;
}

function expectSkillGroups(document: ResumePdfDocument): void {
  expect(skillGroupItems(document, messages.skills.frontend)).toEqual([
    'React',
    'TypeScript',
  ]);
  expect(skillGroupItems(document, messages.skills.backend)).toEqual([
    'Django',
  ]);
  expect(
    skillGroupItems(document, messages.skills['database-systems']),
  ).toEqual(['PostgreSQL']);
  // Unknown catalog slugs render as humanized labels.
  expect(skillGroupItems(document, 'Custom Tools')).toEqual(['Gadget']);
}

function expectProjectsAndSkillGroups(document: ResumePdfDocument): void {
  expectResumeProjects(document);
  expectSkillGroups(document);
}

describe('toPortfolioResumePdfDocument', () => {
  it('maps the site document into the shared resume document contract', () => {
    const document = buildDocument(resumeInputProjects);

    expect(document.schemaVersion).toBe(1);
    expectBasicsExperienceAndLanguages(document);
    expectProjectsAndSkillGroups(document);
  });

  it('falls back to the first three summary items when highlights are absent', () => {
    const document = buildDocument(
      [
        project({
          summary: ['One', 'Two', 'Three', 'Four'],
        }),
      ],
      [],
    );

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
