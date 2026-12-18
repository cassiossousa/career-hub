import { render, screen } from '@testing-library/react';
import { TranslationProvider } from '../../i18n/Provider';
import type { WorkRole } from '../../services/portfolio/siteMappers';
import type { GithubProject, SiteDocument } from '../../types/portfolioSite';
import { ResumeDocument } from './ResumeDocument';

const document: SiteDocument = {
  basics: {
    fullName: 'Fixture Person',
    headline: 'Fixture Headline',
    subtitle: 'Fixture Subtitle',
    links: [
      { kind: 'github', url: 'https://github.com/fixture', label: 'GitHub' },
    ],
  },
  summary: 'Fixture summary text.',
  summarySkills: [],
  experience: [],
  skillGroups: [],
  languages: [
    {
      language: 'portuguese',
      proficiency: 'Native',
      name: 'Portuguese',
      proficiencyLabel: 'Native',
    },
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
    bullets: [{ line: 'Built accessible interfaces', skills: [] }],
  },
];

const projects: GithubProject[] = [
  {
    slug: 'portfolio',
    title: 'Portfolio application',
    description: '',
    repoUrl: 'https://github.com/example/portfolio',
    technologies: ['React', 'TypeScript'],
    summary: [],
    highlights: ['Built a feature-oriented React application'],
    topics: ['resume'],
    featured: true,
  },
];

function renderResumeDocument() {
  return render(
    <TranslationProvider>
      <ResumeDocument document={document} roles={roles} projects={projects} />
    </TranslationProvider>,
  );
}

describe('ResumeDocument', () => {
  it('renders resume sections, experience, projects, and languages', () => {
    renderResumeDocument();

    expect(
      screen.getByRole('heading', { level: 2, name: 'Fixture Person' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fixture summary text.')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Frontend Engineer' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Example Inc.')).toBeInTheDocument();
    expect(screen.getByText('Built accessible interfaces')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Projects' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Portfolio application' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Built a feature-oriented React application'),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('link', { name: 'GitHub' })
        .map((link) => link.getAttribute('href')),
    ).toContain('https://github.com/example/portfolio');
    expect(screen.getByText('Portuguese').closest('li')).toHaveTextContent(
      'Portuguese - Native',
    );
    expect(screen.getByText('English').closest('li')).toHaveTextContent(
      'English - Fluent',
    );
  });

  it('renders the projects layout switcher', () => {
    renderResumeDocument();

    expect(
      screen.getByRole('group', { name: 'Projects section layout' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Single column' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Two columns' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
});
