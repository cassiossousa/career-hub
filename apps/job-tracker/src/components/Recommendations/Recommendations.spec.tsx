import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';
import { delay } from 'msw/utils/delay';
import { useLocation } from 'react-router-dom';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import { server } from '../../mocks/server';
import { useFilterStore } from '../../store/filterStore';
import { useUIStore } from '../../store/uiStore';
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

function rankedJob(id: number, title: string) {
  const seed = seedJobs[0];
  if (!seed) throw new Error('missing seed job at index 0');
  return {
    ...seed,
    id,
    title,
    applicationId: null,
    applicationStatus: null,
  };
}

function matchResult(score: number) {
  return {
    score,
    algorithm: 'hybrid' as const,
    baseline: { kind: 'portfolio' as const, locale: 'en', applicationId: null },
    components: {},
    matchedTerms: [],
    missingTerms: [],
    requirements: [],
  };
}

function renderedJobTitles(): (string | null)[] {
  return screen
    .getAllByRole('heading', { level: 3 })
    .map((el) => el.textContent);
}

function mockJobsAndRank(
  jobs: ReturnType<typeof rankedJob>[],
  scores: Record<number, number>,
) {
  mockApiJson('get', '/api/jobs', { jobs, total: jobs.length });
  mockApiJson('post', '/api/match/rank', {
    results: Object.entries(scores)
      .map(([jobId, score]) => ({
        jobId: Number(jobId),
        result: matchResult(score),
      }))
      .toSorted((a, b) => b.result.score - a.result.score || a.jobId - b.jobId),
  });
}

describe('Recommendations', () => {
  beforeEach(() => {
    useFilterStore.getState().resetFilters();
    useUIStore.setState({ recommendationMinMatchScore: null });
  });

  it('renders recommended job cards', async () => {
    renderWithProviders(<Recommendations />);
    await waitFor(() => {
      expect(
        screen.getByText(/Recommended|recommendations/i),
      ).toBeInTheDocument();
    });
    await waitFor(
      () => {
        expectJobTitlesRendered();
      },
      { timeout: 8000 },
    );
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
    await waitFor(
      () => {
        expect(
          screen
            .getAllByRole('button')
            .some((el) => el.textContent.includes('Frontend Developer')),
        ).toBe(true);
      },
      { timeout: 8000 },
    );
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

describe('Recommendations match ranking', () => {
  beforeEach(() => {
    useFilterStore.getState().resetFilters();
    useUIStore.setState({ recommendationMinMatchScore: null });
  });

  it('orders recommendations by portfolio match score and shows match chips', async () => {
    const jobs = [
      rankedJob(301, 'Weak Match Role'),
      rankedJob(302, 'Strong Match Role'),
      rankedJob(303, 'Mid Match Role'),
    ];
    mockJobsAndRank(jobs, { 301: 30, 302: 90, 303: 60 });

    renderWithProviders(<Recommendations />);

    await waitFor(() => {
      expect(renderedJobTitles()).toEqual([
        'Strong Match Role',
        'Mid Match Role',
        'Weak Match Role',
      ]);
    });
    expect(screen.getByText('Match 90%')).toBeInTheDocument();
    expect(screen.getByText('Match 30%')).toBeInTheDocument();
  }, 30000);

  it('hides jobs below the configured minimum match score', async () => {
    useUIStore.setState({ recommendationMinMatchScore: 50 });
    const jobs = [
      rankedJob(311, 'Below Floor Role'),
      rankedJob(312, 'Above Floor Role'),
    ];
    mockJobsAndRank(jobs, { 311: 30, 312: 80 });

    renderWithProviders(<Recommendations />);

    await waitFor(() => {
      expect(renderedJobTitles()).toEqual(['Above Floor Role']);
    });
    expect(screen.queryByText('Below Floor Role')).not.toBeInTheDocument();
  }, 30000);

  it('shows every ranked job when no minimum score is set', async () => {
    const jobs = [rankedJob(321, 'Low Role'), rankedJob(322, 'High Role')];
    mockJobsAndRank(jobs, { 321: 10, 322: 95 });

    renderWithProviders(<Recommendations />);

    await waitFor(() => {
      expect(renderedJobTitles()).toEqual(['High Role', 'Low Role']);
    });
  }, 30000);

  it('falls back to the unranked list when match ranking fails', async () => {
    const jobs = [rankedJob(331, 'First Role'), rankedJob(332, 'Second Role')];
    mockApiJson('get', '/api/jobs', { jobs, total: jobs.length });
    mockApiJson(
      'post',
      '/api/match/rank',
      { error: { code: 'UPSTREAM', message: 'Rank unavailable' } },
      500,
    );

    renderWithProviders(<Recommendations />);

    await waitFor(() => {
      expect(renderedJobTitles()).toEqual(['First Role', 'Second Role']);
    });
    expect(screen.queryByText(/Match \d+%/)).not.toBeInTheDocument();
  }, 30000);

  it('explains the floor when every match scores below it', async () => {
    useUIStore.setState({ recommendationMinMatchScore: 80 });
    const jobs = [rankedJob(341, 'Mediocre Role'), rankedJob(342, 'Okay Role')];
    mockJobsAndRank(jobs, { 341: 40, 342: 55 });

    renderWithProviders(<Recommendations />);

    expect(await screen.findByText(/minimum match score/i)).toBeInTheDocument();
    expect(screen.queryByText('Mediocre Role')).not.toBeInTheDocument();
  }, 30000);

  it('shows a loading state while match ranking is pending', async () => {
    const jobs = [rankedJob(351, 'Pending Role')];
    mockApiJson('get', '/api/jobs', { jobs, total: jobs.length });
    server.use(
      http.post('/api/match/rank', async () => {
        await delay(2000);
        return HttpResponse.json({ results: [] });
      }),
    );

    renderWithProviders(<Recommendations />);

    // Wait for the jobs query to resolve (section title renders), then the
    // still-pending rank query must show a skeleton instead of the card.
    expect(
      await screen.findByRole('heading', { name: /recommended jobs/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/loading/i)).toBeInTheDocument();
    expect(screen.queryByText('Pending Role')).not.toBeInTheDocument();
  }, 30000);
});
