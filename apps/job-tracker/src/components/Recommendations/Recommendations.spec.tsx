import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { useLocation } from 'react-router-dom';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import { server } from '../../mocks/server';
import { useFilterStore } from '../../store/filterStore';
import {
  expectErrorWithRetry,
  expectJobTitlesRendered,
  mockApiJson,
  renderWithProviders,
} from '../../test/TestUtils';
import { Recommendations } from './Recommendations';

function PathnameProbe() {
  const { pathname } = useLocation();
  return <div data-testid="pathname">{pathname}</div>;
}

describe('Recommendations', () => {
  beforeEach(() => {
    useFilterStore.getState().resetFilters();
  });

  it('renders recommended job cards', async () => {
    renderWithProviders(<Recommendations />);
    await waitFor(() => {
      expect(
        screen.getByText(/Recommended|recommendations/i),
      ).toBeInTheDocument();
    });
    expectJobTitlesRendered();
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });

  it('navigates to the job detail page when a card is clicked', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <Recommendations />
        <PathnameProbe />
      </>,
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Recommended|recommendations/i),
      ).toBeInTheDocument();
    });
    const card = screen
      .getAllByRole('button')
      .find((el) => el.textContent.includes('Frontend Developer'));
    if (!card) throw new Error('expected a job card button');
    await user.click(card);
    await waitFor(() => {
      expect(screen.getByTestId('pathname').textContent).toMatch(
        /^\/jobs\/\d+$/,
      );
    });
  });

  it('shows an error state when the request fails', async () => {
    mockApiJson(
      'get',
      '/api/jobs',
      { error: { code: 'UPSTREAM', message: 'Jobs unavailable' } },
      500,
    );
    renderWithProviders(<Recommendations />);
    await expectErrorWithRetry('Jobs unavailable');
  });

  it('sends active store filters to the jobs request', async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get('/api/jobs', ({ request }) => {
        requestedUrls.push(request.url);
        return HttpResponse.json({
          jobs: seedJobs.slice(0, 5),
          total: seedJobs.length,
        });
      }),
    );
    useFilterStore.getState().setLevel('senior');
    renderWithProviders(<Recommendations />);
    await waitFor(() => {
      expect(requestedUrls.some((url) => url.includes('level=senior'))).toBe(
        true,
      );
    });
  });

  it('shows the empty state when search filters out every recommendation', async () => {
    useFilterStore.getState().setSearch('no-such-job-xyz');
    renderWithProviders(<Recommendations />);
    expect(
      await screen.findByText('No recommended jobs at the moment.'),
    ).toBeInTheDocument();
    expect(useFilterStore.getState().search).toBe('no-such-job-xyz');
    expect(screen.queryAllByRole('link', { name: /view all/i })).toHaveLength(
      0,
    );
  });

  it('shows an empty state when there are no matches', async () => {
    mockApiJson('get', '/api/jobs', { jobs: [], total: 0 });
    renderWithProviders(<Recommendations />);
    expect(
      await screen.findByText('No recommended jobs at the moment.'),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: /view all/i })).toHaveLength(
      0,
    );
  });
});
