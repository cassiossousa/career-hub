import { getDictionary } from '../../i18n/dictionaries';
import type { Project } from '../../types/project';
import type { WorkRole } from '../work-experience/workModel';
import {
  buildPortfolioResumePdfLabels,
  toPortfolioResumePdfDocument,
} from './resumeDocument';

const messages = getDictionary('en');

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

function project(overrides: Partial<Project>): Project {
  return {
    slug: 'example',
    title: 'Example project',
    topics: ['resume'],
    ...overrides,
  };
}

describe('toPortfolioResumePdfDocument', () => {
  it('maps portfolio content into the shared resume document contract', () => {
    const document = toPortfolioResumePdfDocument({
      roles,
      projects: [
        project({
          title: 'Resume project',
          technologies: ['React', 'TypeScript'],
          repo: 'https://github.com/example/resume',
          demo: 'https://example.com/demo',
          highlights: ['Shipped the public resume page'],
        }),
        project({
          slug: 'other',
          title: 'Other project',
          topics: ['blog'],
          technologies: ['Django'],
        }),
      ],
      languages: [{ name: 'English', proficiency: 'Fluent' }],
      messages,
    });

    expect(document.schemaVersion).toBe(1);
    expect(document.basics.fullName).toBe(messages.home.name);
    expect(document.basics.headline).toBe(messages.home.title);
    expect(document.basics.subtitle).toBe(messages.home.subtitle);
    expect(document.basics.links).toEqual([
      expect.objectContaining({ label: messages.links.github }),
      expect.objectContaining({ label: messages.links.linkedin }),
    ]);
    expect(document.basics.links.map((link) => link.url)).toEqual([
      `https://github.com/${messages.home.username}`,
      `https://www.linkedin.com/in/${messages.home.username}`,
    ]);
    expect(document.summary).toBe(messages.resume.summary);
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
      roles: [],
      projects: [
        project({
          summary: ['One', 'Two', 'Three', 'Four'],
        }),
      ],
      languages: [],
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
