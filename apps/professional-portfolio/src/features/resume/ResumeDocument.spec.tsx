import { render, screen } from '@testing-library/react';
import { getDictionary } from '../../i18n/dictionaries';
import { TranslationProvider } from '../../i18n/Provider';
import type { Project } from '../../types/project';
import ResumeDocument from './ResumeDocument';

const mockUsePortfolioLanguages = jest.fn(() => ({
  status: 'ready' as const,
  languages: [] as {
    language: string;
    proficiency: string;
    name: string;
    proficiencyLabel: string;
  }[],
}));

jest.mock('../../services/portfolio/languages', () => ({
  usePortfolioLanguages: () => mockUsePortfolioLanguages(),
}));

describe('ResumeDocument', () => {
  it('renders resume sections, experience, and selected projects as React content', () => {
    const messages = getDictionary('en');
    const roles = [
      {
        company: 'Example Inc.',
        title: 'Frontend Engineer',
        location: 'Remote',
        period: 'Jan 2022 - Present',
        bullets: [{ line: 'Built accessible interfaces', skills: [] }],
      },
    ];
    const projects: Project[] = [
      {
        slug: 'portfolio',
        title: 'Portfolio application',
        topics: ['resume'],
        repo: 'https://github.com/example/portfolio',
        technologies: ['React', 'TypeScript'],
        highlights: ['Built a feature-oriented React application'],
      },
    ];

    render(
      <TranslationProvider>
        <ResumeDocument roles={roles} projects={projects} />
      </TranslationProvider>,
    );

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: messages.home.name,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(messages.resume.summary)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Frontend Engineer' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Example Inc.')).toBeInTheDocument();
    expect(screen.getByText('Built accessible interfaces')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: messages.projects.title }),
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
    expect(
      screen.getByText(
        `${messages.resume.languages.portuguese.name} — ${messages.resume.languages.portuguese.proficiency}`,
      ),
    ).toBeInTheDocument();
  });

  it('renders API-provided languages when available', () => {
    mockUsePortfolioLanguages.mockReturnValueOnce({
      status: 'ready',
      languages: [
        {
          language: 'english',
          proficiency: 'c2',
          name: 'English',
          proficiencyLabel: 'Fluent',
        },
      ],
    });

    render(
      <TranslationProvider>
        <ResumeDocument roles={[]} projects={[]} />
      </TranslationProvider>,
    );

    expect(screen.getByText('English — Fluent')).toBeInTheDocument();
  });
});
