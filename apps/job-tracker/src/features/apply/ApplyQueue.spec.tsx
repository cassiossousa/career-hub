import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routePaths } from '../../app/routePaths';
import { mockApiJson, renderWithProviders } from '../../test/TestUtils';
import { ApplyQueue } from './ApplyQueue';

describe('ApplyQueue', () => {
  it('lists seeded apply runs', async () => {
    renderWithProviders(<ApplyQueue />);
    expect(
      await screen.findByRole('columnheader', { name: 'Job' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'ATS' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Greenhouse').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ready for review').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Submitted').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Needs human').length).toBeGreaterThan(0);
  });

  it('filters runs by status chip', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ApplyQueue />);
    await screen.findByRole('columnheader', { name: 'Job' });

    const bodyRows = () =>
      screen.getAllByRole('row').filter((row) => row.closest('tbody'));
    expect(bodyRows()).toHaveLength(5);

    await user.click(screen.getByRole('button', { name: 'Submitted' }));

    expect(await screen.findAllByRole('row')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Submitted' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'All statuses' }));
    expect(await screen.findAllByRole('row')).toHaveLength(6);
  });

  it('offers a browse-jobs CTA when the queue is empty', async () => {
    mockApiJson('get', '/api/apply-runs', { runs: [], total: 0 });
    renderWithProviders(<ApplyQueue />);

    expect(await screen.findByText(/No apply runs yet/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Browse job openings' }),
    ).toHaveAttribute('href', '/jobs');
  });

  it('links each run to its review screen', async () => {
    renderWithProviders(<ApplyQueue />);
    const links = await screen.findAllByRole('link');
    expect(
      links.some((l) => l.getAttribute('href') === routePaths.applyRun('1')),
    ).toBe(true);
  });
});
