import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TranslationProvider } from '../../i18n/Provider';
import {
  installSiteDataSpecLifecycle,
  mockFetch,
} from '../../test/siteDataFixture';
import { Projects } from './Projects';

installSiteDataSpecLifecycle();

function renderProjects() {
  render(
    <MemoryRouter>
      <TranslationProvider>
        <Projects />
      </TranslationProvider>
    </MemoryRouter>,
  );
}

describe('Projects', () => {
  it('lists only featured or resume-tagged projects with links and metadata', async () => {
    mockFetch();
    renderProjects();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Projects' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: 'Fixture App' }),
    ).toHaveAttribute('href', '/projects/fixture-app');
    expect(screen.queryByText('Fixture Lib')).not.toBeInTheDocument();

    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByLabelText('42 stars')).toBeInTheDocument();
    const githubLink = screen.getByRole('link', { name: 'GitHub' });
    const demoLink = screen.getByRole('link', { name: 'Demo' });
    expect(githubLink).toHaveAttribute(
      'href',
      'https://github.com/fixture/fixture-app',
    );
    expect(demoLink).toHaveAttribute('href', 'https://fixture.example.com');

    const card = screen.getByRole('article');
    expect(
      within(card).getByRole('link', { name: 'Fixture App' }),
    ).toBeInTheDocument();
  });

  it('renders at most three summary bullets per project', async () => {
    mockFetch();
    renderProjects();

    const card = await screen.findByRole('article');
    const bullets = within(card).getByRole('list');
    expect(within(bullets).getAllByRole('listitem')).toHaveLength(3);
    expect(
      within(bullets).queryByText('Fixture summary bullet four'),
    ).not.toBeInTheDocument();
  });
});
