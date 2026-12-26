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

    expect(
      screen.getAllByRole('row').filter((row) => row.closest('tbody')),
    ).toHaveLength(5);

    await user.click(screen.getByRole('button', { name: 'Submitted' }));

    expect(await screen.findAllByRole('row')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Submitted' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'All statuses' }));
    expect(await screen.findAllByRole('row')).toHaveLength(6);
  });

  it('clears the status filter when the active chip is clicked again', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ApplyQueue />);
    await screen.findByRole('columnheader', { name: 'Job' });

    const submittedChip = screen.getByRole('button', { name: 'Submitted' });
    await user.click(submittedChip);
    expect(await screen.findAllByRole('row')).toHaveLength(2);

    await user.click(submittedChip);
    expect(await screen.findAllByRole('row')).toHaveLength(6);
    expect(submittedChip).toHaveAttribute('aria-pressed', 'false');
  });

  it('falls back to the job id when the job summary is unavailable', async () => {
    mockApiJson('get', '/api/apply-runs', {
      runs: [
        {
          id: 77,
          applicationId: 1,
          jobId: 999,
          status: 'queued',
          provider: 'greenhouse',
          attempt: 1,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00Z',
          error: null,
          formFields: [],
          proposedAnswers: {},
          artifacts: {},
          result: null,
          submittedAt: null,
        },
      ],
      total: 1,
    });
    mockApiJson('get', '/api/jobs/999', { detail: 'Not found' }, 404);
    renderWithProviders(<ApplyQueue />);

    expect(await screen.findByText('Job #999')).toBeInTheDocument();
    expect(screen.getByText('-')).toBeInTheDocument();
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
