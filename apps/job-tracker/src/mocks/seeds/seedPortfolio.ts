import type {
  Portfolio,
  PortfolioContent,
} from '../../services/types/portfolio';
import {
  daysAgo,
  PERSON_NAME,
  TITLE_SENIOR_FRONTEND_ENGINEER,
} from './seedShared';

export const enContent: PortfolioContent = {
  basics: {
    fullName: PERSON_NAME,
    headline: TITLE_SENIOR_FRONTEND_ENGINEER,
    subtitle: 'React | TypeScript | Design systems',
    location: 'Remote',
    links: [
      { kind: 'github', url: 'https://github.com/cassiossousa', label: null },
      {
        kind: 'linkedin',
        url: 'https://linkedin.com/in/cassiossousa',
        label: null,
      },
    ],
  },
  summary:
    'Frontend engineer with 8+ years building design systems and ' +
    'accessible React applications.',
  experience: [
    {
      company: 'Acme Corp',
      role: TITLE_SENIOR_FRONTEND_ENGINEER,
      location: 'Remote',
      start: '2021-03',
      end: null,
      present: true,
      bullets: [
        {
          text: 'Led migration to React + TypeScript across 3 products',
          skills: ['React', 'TypeScript'],
        },
        {
          text: 'Built accessible component library used by 40 engineers',
          skills: ['Accessibility', 'Design systems'],
        },
      ],
    },
  ],
  skillGroups: [
    {
      category: 'frontend',
      items: ['React', 'TypeScript'],
    },
  ],
  summarySkills: ['React', 'TypeScript', 'Vite'],
  projects: [
    {
      slug: 'career-hub',
      title: 'Career Hub',
      summary: 'Job tracker and portfolio monorepo',
      highlights: ['React', 'TypeScript', 'Vite'],
      repoUrl: 'https://github.com/cassiossousa/career-hub',
      demoUrl: null,
      featured: true,
      technologies: ['React', 'TypeScript'],
      topics: ['portfolio', 'job-search'],
      category: 'fullstack',
      stars: 12,
    },
  ],
  languages: [
    {
      language: 'portuguese',
      proficiency: 'native',
      labels: {
        'pt-BR': { name: 'Português', proficiency: 'Nativo' },
        en: { name: 'Portuguese', proficiency: 'Native' },
      },
    },
    {
      language: 'english',
      proficiency: 'c1',
      labels: {
        'pt-BR': { name: 'Inglês', proficiency: 'C1' },
        en: { name: 'English', proficiency: 'C1' },
      },
    },
  ],
};

const ptBRContent: PortfolioContent = {
  ...enContent,
  basics: {
    ...enContent.basics,
    headline: 'Engenheiro Frontend Sênior',
    subtitle: 'React | TypeScript | Design systems',
  },
};

export const seedPortfolio: Portfolio = {
  id: 1,
  filters: {
    levels: ['mid', 'senior'],
    areas: ['frontend', 'fullstack'],
    locations: [],
    remoteOnly: false,
  },
  documents: {
    en: enContent,
    'pt-BR': ptBRContent,
  },
  createdAt: daysAgo(30),
  updatedAt: daysAgo(1),
};
