import { expectNoA11yViolations } from '@career-hub/ui/testkit';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { TranslationProvider } from '../../i18n/Provider';
import {
  installSiteDataSpecLifecycle,
  mockFetch,
} from '../../test/siteDataFixture';
import { ProjectDetails } from './ProjectDetails';

installSiteDataSpecLifecycle();

function renderDetails(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <TranslationProvider>
        <Routes>
          <Route
            path={routePaths.projectDetails}
            element={<ProjectDetails />}
          />
        </Routes>
      </TranslationProvider>
    </MemoryRouter>,
  );
}

function expectExternalLinks() {
  const githubLink = screen.getByRole('link', { name: 'GitHub' });
  const demoLink = screen.getByRole('link', { name: 'Live Demo' });
  expect(githubLink).toHaveAttribute(
    'href',
    'https://github.com/fixture/fixture-app',
  );
  expect(demoLink).toHaveAttribute('href', 'https://fixture.example.com');
}

describe('ProjectDetails', () => {
  it('renders the project detail sections and external links', async () => {
    mockFetch();
    renderDetails('/projects/fixture-app');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fixture App' }),
    ).toHaveTextContent('Fixture App');
    expect(screen.getByText('Fixture description')).toBeInTheDocument();
    expect(screen.getByText('Fixture summary bullet')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { level: 2, name: 'Highlights' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fixture highlight')).toBeInTheDocument();

    expectExternalLinks();
  });

  it('omits empty sections for sparse projects', async () => {
    mockFetch();
    renderDetails('/projects/fixture-lib');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fixture Lib' }),
    ).toHaveTextContent('Fixture Lib');
    expect(
      screen.queryByRole('heading', { level: 2, name: 'Highlights' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Live Demo' }),
    ).not.toBeInTheDocument();
  });

  it('renders the not-found state with a way back to the projects list', async () => {
    mockFetch();
    renderDetails('/projects/missing');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Project not found',
      }),
    ).toHaveTextContent('Project not found');
    expect(
      screen.getByRole('link', { name: 'Back to projects' }),
    ).toHaveAttribute('href', routePaths.projects);
  });
});

describe('ProjectDetails accessibility', () => {
  it('has no axe violations', async () => {
    mockFetch();
    const { container } = renderDetails('/projects/fixture-app');
    await screen.findByRole('heading', { level: 1, name: 'Fixture App' });
    await expectNoA11yViolations(container);
  });
});
