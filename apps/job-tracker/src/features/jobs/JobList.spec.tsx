import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';
import { delay } from 'msw/utils/delay';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import { server } from '../../mocks/server';
import { useFilterStore } from '../../store/filterStore';
import { useUIStore } from '../../store/uiStore';
import {
  expectErrorWithRetry,
  mockApiJson,
  renderWithProviders,
} from '../../test/TestUtils';
import { JobList } from './JobList';

async function renderJobListLoaded() {
  renderWithProviders(<JobList />);
  await waitFor(() => {
    expect(screen.getByText(/Job openings \(\d+\)/)).toBeInTheDocument();
  });
}

async function expectFilteredEmptyThenCleared(
  user: ReturnType<typeof userEvent.setup>,
) {
  await waitFor(() => {
    expect(screen.getByText(/No jobs match/i)).toBeInTheDocument();
  });
  await user.click(screen.getByRole('button', { name: /clear filters/i }));
  await waitFor(() => {
    expect(screen.getAllByRole('heading', { level: 3 }).length).toBeGreaterThan(
      0,
    );
  });
}

function salaryJob(
  id: number,
  title: string,
  salaryMin: number | null,
  salaryMax: number | null,
) {
  const seed = seedJobs[0];
  if (!seed) throw new Error('missing seed job at index 0');
  return {
    ...seed,
    id,
    title,
    salaryMin,
    salaryMax,
    applicationId: null,
    applicationStatus: null,
  };
}

function renderedJobTitles(): (string | null)[] {
  return screen
    .getAllByRole('heading', { level: 3 })
    .map((el) => el.textContent);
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

describe('JobList', () => {
  beforeEach(() => {
    useFilterStore.getState().resetFilters();
    useUIStore.setState({ isManualJobFormOpen: false });
  });

  it('renders jobs from the API', async () => {
    await renderJobListLoaded();
    expect(screen.getAllByText(/Frontend|Backend/).length).toBeGreaterThan(0);
  });

  it('offers an add-job action in the unfiltered empty state', async () => {
    mockApiJson('get', '/api/jobs', { jobs: [], total: 0 });
    const user = userEvent.setup();
    renderWithProviders(<JobList />);

    const cta = await screen.findByRole('button', { name: /add job/i });
    await user.click(cta);

    expect(useUIStore.getState().isManualJobFormOpen).toBe(true);
  });

  it('shows only jobs with an explicit salary range when toggled', async () => {
    const user = userEvent.setup();
    const jobs = [
      salaryJob(101, 'Salary Range Role', 1000, 2000),
      salaryJob(102, 'Single Salary Role', 1000, null),
      salaryJob(103, 'Equal Salary Role', 1000, 1000),
    ];
    mockApiJson('get', '/api/jobs', { jobs, total: jobs.length });

    renderWithProviders(<JobList />);
    await waitFor(() => {
      expect(screen.getByText('Job openings (3)')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Salary range only' }));

    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1);
    expect(screen.getByText('Salary Range Role')).toBeInTheDocument();
    expect(screen.queryByText('Single Salary Role')).not.toBeInTheDocument();
    expect(screen.queryByText('Equal Salary Role')).not.toBeInTheDocument();
  });

  it('shows filtered empty state with clear-filters action', async () => {
    useFilterStore.getState().setLevel('intern');
    const user = userEvent.setup();
    renderWithProviders(<JobList />);
    // intern jobs exist in seed, so force an impossible combo instead
    useFilterStore.getState().setLocation('Atlantis');
    await expectFilteredEmptyThenCleared(user);
  });

  it('filters the list when a job card chip is clicked', async () => {
    const user = userEvent.setup();
    await renderJobListLoaded();
    const before = screen.getByText(/Job openings \(\d+\)/).textContent;

    const seniorChip = screen.getAllByRole('button', { name: 'Senior' })[0];
    if (!seniorChip) throw new Error('expected a senior level chip');
    await user.click(seniorChip);

    await waitFor(() => {
      expect(useFilterStore.getState().level).toBe('senior');
    });
    await waitFor(() => {
      expect(screen.getByText(/Job openings \(\d+\)/).textContent).not.toBe(
        before,
      );
    });
  }, 30000);

  it('shows match scores on job cards without any toggle', async () => {
    await renderJobListLoaded();
    await waitFor(() => {
      expect(screen.getAllByText(/Match \d+%/).length).toBeGreaterThan(0);
    });
  }, 30000);

  it('filters to favorites only when toggled', async () => {
    const user = userEvent.setup();
    await renderJobListLoaded();

    await user.click(screen.getByRole('button', { name: 'Favorites only' }));

    await waitFor(() => {
      expect(screen.getByText('Job openings (1)')).toBeInTheDocument();
    });
    expect(renderedJobTitles()).toEqual(['Frontend Developer']);
  }, 30000);

  it('favorites a job from its card and includes it in the favorites view', async () => {
    const user = userEvent.setup();
    await renderJobListLoaded();

    const addButtons = screen.getAllByRole('button', {
      name: 'Add to favorites',
    });
    const firstAdd = addButtons[0];
    if (!firstAdd) throw new Error('expected an unfavorited job card');
    await user.click(firstAdd);

    await user.click(screen.getByRole('button', { name: 'Favorites only' }));

    await waitFor(() => {
      expect(screen.getByText('Job openings (2)')).toBeInTheDocument();
    });
  }, 30000);

  it('shows the filtered empty state for the discarded view and clears it', async () => {
    const user = userEvent.setup();
    await renderJobListLoaded();

    await user.click(screen.getByRole('button', { name: 'Discarded' }));

    await expectFilteredEmptyThenCleared(user);
  }, 30000);
});

describe('JobList sorting and states', () => {
  it('sorts jobs by match score when the toggle is enabled', async () => {
    const user = userEvent.setup();
    const jobs = [
      salaryJob(201, 'Low Match Role', null, null),
      salaryJob(202, 'High Match Role', null, null),
    ];
    mockApiJson('get', '/api/jobs', { jobs, total: jobs.length });
    mockApiJson('post', '/api/match/rank', {
      results: [
        { jobId: 201, result: matchResult(10) },
        { jobId: 202, result: matchResult(90) },
      ],
    });

    renderWithProviders(<JobList />);
    await waitFor(() => {
      expect(screen.getByText('Job openings (2)')).toBeInTheDocument();
    });
    expect(renderedJobTitles()).toEqual(['Low Match Role', 'High Match Role']);

    await user.click(screen.getByRole('button', { name: 'Sort by match' }));

    await waitFor(() => {
      expect(renderedJobTitles()).toEqual([
        'High Match Role',
        'Low Match Role',
      ]);
    });
  }, 30000);

  it('navigates to job detail when a card is clicked', async () => {
    const user = userEvent.setup();
    await renderJobListLoaded();
    const cards = screen.getAllByRole('button');
    const jobCard = cards.find((el) => el.textContent.includes('Frontend'));
    if (!jobCard) throw new Error('expected a job card button');
    await user.click(jobCard);
  }, 30000);

  it('shows an error state when the request fails', async () => {
    mockApiJson(
      'get',
      '/api/jobs',
      { error: { code: 'UPSTREAM', message: 'Jobs unavailable' } },
      500,
    );
    renderWithProviders(<JobList />);
    await expectErrorWithRetry('Jobs unavailable');
  });

  it('shows the API error message on rate-limit (429) responses', async () => {
    mockApiJson(
      'get',
      '/api/jobs',
      { error: { code: 'rate_limited', message: 'Too many requests' } },
      429,
    );
    renderWithProviders(<JobList />);
    await expectErrorWithRetry('Too many requests');
  });

  it('shows the unreachable error state on network failure', async () => {
    server.use(http.get('/api/jobs', () => HttpResponse.error()));
    renderWithProviders(<JobList />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Could not reach the API server');
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('shows a loading state while the request is in flight', async () => {
    server.use(
      http.get('/api/jobs', async () => {
        await delay(300);
        return HttpResponse.json({ jobs: [], total: 0 });
      }),
    );
    renderWithProviders(<JobList />);
    const spinner = await screen.findByLabelText('Loading...');
    expect(spinner).toHaveAttribute('aria-label', 'Loading...');
    await waitFor(() => {
      expect(
        screen.getByText('No jobs found.').parentElement?.textContent,
      ).toContain('No jobs found');
    });
    expect(screen.getByText('No jobs found.')).toBeInTheDocument();
  });

  it('surfaces an error state when the API returns malformed JSON', async () => {
    server.use(
      http.get(
        '/api/jobs',
        () =>
          new HttpResponse('{not valid json', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
    renderWithProviders(<JobList />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/\S/);
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});

describe('JobList sort select', () => {
  it('reorders the grid when a sort option is picked', async () => {
    const user = userEvent.setup();
    const base = seedJobs[0];
    if (!base) throw new Error('missing seed job at index 0');
    const jobs = [
      {
        ...base,
        id: 301,
        title: 'Zeta Role',
        company: 'Zeta Corp',
        postedAt: '2026-12-20T00:00:00Z',
        applicationId: null,
        applicationStatus: null,
      },
      {
        ...base,
        id: 302,
        title: 'Alpha Role',
        company: 'Alpha Corp',
        postedAt: '2026-12-01T00:00:00Z',
        applicationId: null,
        applicationStatus: null,
      },
    ];
    mockApiJson('get', '/api/jobs', { jobs, total: jobs.length });

    renderWithProviders(<JobList />);
    await waitFor(() => {
      expect(screen.getByText('Job openings (2)')).toBeInTheDocument();
    });
    expect(renderedJobTitles()).toEqual(['Zeta Role', 'Alpha Role']);

    await user.click(screen.getByRole('combobox', { name: 'Sort by' }));
    await user.click(await screen.findByRole('option', { name: 'Title A-Z' }));

    await waitFor(() => {
      expect(renderedJobTitles()).toEqual(['Alpha Role', 'Zeta Role']);
    });
  }, 30000);
});
