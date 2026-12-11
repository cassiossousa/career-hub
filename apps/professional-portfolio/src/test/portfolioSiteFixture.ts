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
  summarySkills: [],
  experience: [
    {
      company: 'Older Corp',
      role: 'Developer',
      start: '2018-01',
      end: '2020-01',
      bullets: [{ text: 'Older bullet', skills: ['React'] }],
    },
    {
      company: 'Newer Corp',
      role: 'Senior Developer',
      location: 'Remote',
      start: '2022-06',
      present: true,
      bullets: [
        { text: 'Newer bullet one', skills: ['TypeScript', 'Cursor'] },
        { text: 'Newer bullet two', skills: [] },
      ],
    },
  ],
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

export const sitePayloadFixture: PortfolioSitePayload = {
  documents: {
    en: siteDocumentFixture,
    'pt-BR': {
      ...siteDocumentFixture,
      basics: { ...siteDocumentFixture.basics, fullName: 'Pessoa Fixture' },
    },
  },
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
    summary: [],
    highlights: [],
    topics: ['library'],
    featured: false,
  },
];
