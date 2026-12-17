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
  it('lists every project from the feed with links and metadata', async () => {
    mockFetch();
    renderProjects();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Projects' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: 'Fixture App' }),
    ).toHaveAttribute('href', '/projects/fixture-app');
    // The API feed is the curation point - no client-side re-filtering.
    expect(screen.getByRole('link', { name: 'Fixture Lib' })).toHaveAttribute(
      'href',
      '/projects/fixture-lib',
    );

    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByLabelText('42 stars')).toBeInTheDocument();
    const appCard = screen
      .getByRole('link', { name: 'Fixture App' })
      .closest('article');
    expect(appCard).not.toBeNull();
    const card = within(appCard as HTMLElement);
    const githubLink = card.getByRole('link', { name: 'GitHub' });
    const demoLink = card.getByRole('link', { name: 'Demo' });
    expect(githubLink).toHaveAttribute(
      'href',
      'https://github.com/fixture/fixture-app',
    );
    expect(demoLink).toHaveAttribute('href', 'https://fixture.example.com');

    expect(card.getByRole('link', { name: 'Fixture App' })).toBeInTheDocument();
  });

  it('renders at most three summary bullets per project', async () => {
    mockFetch();
    renderProjects();

    const appLink = await screen.findByRole('link', { name: 'Fixture App' });
    const card = appLink.closest('article');
    expect(card).not.toBeNull();
    const bullets = within(card as HTMLElement).getByRole('list');
    expect(within(bullets).getAllByRole('listitem')).toHaveLength(3);
    expect(
      within(bullets).queryByText('Fixture summary bullet four'),
    ).not.toBeInTheDocument();
  });
});
