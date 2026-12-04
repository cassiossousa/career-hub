import { expectNoA11yViolations } from '@career-hub/ui/testkit';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { TranslationProvider } from '../../i18n/Provider';
import { mockPortfolioSiteData } from '../../test/portfolioSiteDataMock';
import { ProjectDetails } from './ProjectDetails';

jest.mock('../../services/portfolio/siteData', () => mockPortfolioSiteData());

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
  it('renders the project detail sections and external links', () => {
    renderDetails('/projects/fixture-app');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Fixture App' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fixture description')).toBeInTheDocument();
    expect(screen.getByText('Fixture summary bullet')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { level: 2, name: 'Highlights' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fixture highlight')).toBeInTheDocument();

    expectExternalLinks();
  });

  it('omits empty sections for sparse projects', () => {
    renderDetails('/projects/fixture-lib');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Fixture Lib' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 2, name: 'Highlights' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Live Demo' }),
    ).not.toBeInTheDocument();
  });

  it('renders the not-found state with a way back to the projects list', () => {
    renderDetails('/projects/missing');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Project not found' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to projects' }),
    ).toHaveAttribute('href', routePaths.projects);
  });
});

describe('ProjectDetails accessibility', () => {
  it('has no axe violations', async () => {
    const { container } = renderDetails('/projects/fixture-app');
    await expectNoA11yViolations(container);
  });
});
