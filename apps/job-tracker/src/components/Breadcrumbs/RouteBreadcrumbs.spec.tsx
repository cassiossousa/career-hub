import { screen } from '@testing-library/react';
import { routePaths } from '../../app/routePaths';
import { renderWithProviders } from '../../test/TestUtils';
import { RouteBreadcrumbs } from './RouteBreadcrumbs';

function renderBreadcrumbs(route: string) {
  return renderWithProviders(<RouteBreadcrumbs />, { route });
}

describe('RouteBreadcrumbs', () => {
  it('renders nothing on top-level routes', () => {
    const { container } = renderBreadcrumbs(routePaths.jobs);
    expect(container).toBeEmptyDOMElement();
  });

  it('keeps the section crumb on unmatched detail paths, hides on unknown sections', () => {
    const first = renderBreadcrumbs('/jobs/abc');
    expect(
      screen.getByRole('link', { name: 'Job openings' }),
    ).toBeInTheDocument();
    first.unmount();
    const second = renderBreadcrumbs('/nowhere');
    expect(second.container).toBeEmptyDOMElement();
  });

  it('links the section and shows the job title on job detail', async () => {
    renderBreadcrumbs(routePaths.jobDetail('1'));
    expect(
      await screen.findByRole('link', { name: 'Job openings' }),
    ).toHaveAttribute('href', routePaths.jobs);
    expect(await screen.findByText('Frontend Developer')).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('resolves the application job title on application detail', async () => {
    renderBreadcrumbs(routePaths.applicationDetail('1'));
    expect(
      await screen.findByRole('link', { name: 'Applications' }),
    ).toHaveAttribute('href', routePaths.applications);
    expect(await screen.findByText('Frontend Developer')).toBeInTheDocument();
  });

  it('resolves the run job title on apply run review', async () => {
    renderBreadcrumbs(routePaths.applyRun('1'));
    expect(await screen.findByRole('link', { name: 'Apply' })).toHaveAttribute(
      'href',
      routePaths.apply,
    );
    expect(
      await screen.findByText('Junior Frontend Developer'),
    ).toBeInTheDocument();
  });
});
