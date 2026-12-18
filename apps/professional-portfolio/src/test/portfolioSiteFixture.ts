import type {
  GithubProject,
  PortfolioSitePayload,
  SiteDocument,
} from '../types/portfolioSite';

export const siteDocumentFixture: SiteDocument = {
  basics: {
    fullName: 'Fixture Person',
    headline: 'Fixture Headline',
    subtitle: 'Fixture Subtitle',
    location: 'BR',
    links: [
      { kind: 'github', url: 'https://github.com/fixture', label: 'github' },
    ],
  },
  summary: 'Fixture summary text.',
  experience: [
    {
      company: 'Older Corp',
      role: 'Developer',
      start: '2018-01',
      end: '2020-01',
      bullets: [{ text: 'Older bullet' }],
    },
    {
      company: 'Newer Corp',
      role: 'Senior Developer',
      location: 'Remote',
      start: '2022-06',
      present: true,
      bullets: [{ text: 'Newer bullet one' }, { text: 'Newer bullet two' }],
    },
  ],
  skillGroups: [
    { category: 'frontend', items: ['React', 'TypeScript'] },
    { category: 'backend', items: ['Node.js'] },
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

export const projectsFixture: GithubProject[] = [
  {
    slug: 'fixture-app',
    title: 'Fixture App',
    description: 'Fixture description',
    repoUrl: 'https://github.com/fixture/fixture-app',
    demoUrl: 'https://fixture.example.com',
    stars: 42,
    technologies: ['React', 'TypeScript'],
    skills: ['React', 'TypeScript', 'Vite'],
    summary: [
      'Fixture summary bullet',
      'Fixture summary bullet two',
      'Fixture summary bullet three',
      'Fixture summary bullet four',
    ],
    highlights: ['Fixture highlight'],
    topics: ['featured', 'resume'],
    featured: true,
  },
  {
    slug: 'fixture-lib',
    title: 'Fixture Lib',
    description: '',
    repoUrl: 'https://github.com/fixture/fixture-lib',
    technologies: ['Python'],
    skills: ['Python', 'FastAPI'],
    summary: [],
    highlights: [],
    topics: ['library'],
    featured: false,
  },
];

/** pt-BR localized variant: same repos, translated editorial fields. */
export const projectsPtBrFixture: GithubProject[] = projectsFixture.map(
  (project) => ({
    ...project,
    title: `${project.title} (pt-BR)`,
    summary: project.summary.map(() => 'Resumo traduzido.'),
  }),
);

export const sitePayloadFixture: PortfolioSitePayload = {
  documents: {
    en: siteDocumentFixture,
    'pt-BR': {
      ...siteDocumentFixture,
      basics: { ...siteDocumentFixture.basics, fullName: 'Pessoa Fixture' },
    },
  },
  projects: {
    en: projectsFixture,
    'pt-BR': projectsPtBrFixture,
  },
};
