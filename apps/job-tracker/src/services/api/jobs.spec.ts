import { renderHook, waitFor } from '@testing-library/react';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import {
  ApiTestWrapper,
  mockApiCaptureJson,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import type { Job, JobListPage, JobStats } from '../types/job';
import {
  useCreateJob,
  useJob,
  useJobDuplicates,
  useJobStats,
  useJobSummariesFor,
  useJobs,
  useVisibleJobs,
} from './jobs';

function currentJobs(result: { data: JobListPage | undefined }): Job[] {
  const data = result.data;
  if (!data) throw new Error('expected jobs data to be defined');
  return data.jobs;
}

describe('useJobs', () => {
  it('returns all seeded jobs unfiltered', async () => {
    const { result } = renderHook(() => useJobs(), { wrapper: ApiTestWrapper });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(currentJobs(result.current).length).toBeGreaterThanOrEqual(4);
  });

  it('applies level filter from query params', async () => {
    const { result } = renderHook(() => useJobs({ level: 'junior' }), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const jobs = currentJobs(result.current);
    expect(jobs.every((j) => j.level === 'junior')).toBe(true);
    expect(jobs.length).toBe(
      seedJobs.filter((j) => j.level === 'junior').length,
    );
  });

  it('passes remoteOnly=false and maxAgeDays params', async () => {
    const { result } = renderHook(
      () => useJobs({ remoteOnly: false, maxAgeDays: 365 }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(currentJobs(result.current).length).toBeGreaterThanOrEqual(4);
  });

  it('returns jobs sorted by most recent posting first', async () => {
    const { result } = renderHook(() => useJobs(), { wrapper: ApiTestWrapper });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const dates = currentJobs(result.current).map((j) =>
      j.postedAt ? new Date(j.postedAt).getTime() : 0,
    );
    expect(dates).toEqual(dates.toSorted((a, b) => b - a));
  });

  it('sends configured params and omits blank and absent values', async () => {
    const capture = mockApiCaptureJson('get', '/api/jobs', {
      jobs: [],
      total: 0,
    });
    const { result, rerender } = renderHook(
      ({ filter }: { filter: Parameters<typeof useJobs>[0] }) =>
        useJobs(filter),
      {
        wrapper: ApiTestWrapper,
        initialProps: {
          filter: {
            source: 'manual',
            level: 'junior',
            location: 'Remote',
            area: 'frontend',
            remoteOnly: true,
            maxAgeDays: 30,
            preset: 'profile',
            favorite: true,
            discarded: 'only',
          },
        },
      },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);

    const params = new URL(capture.requestUrl()).searchParams;
    expect(params.get('source')).toBe('manual');
    expect(params.get('level')).toBe('junior');
    expect(params.get('location')).toBe('Remote');
    expect(params.get('area')).toBe('frontend');
    expect(params.get('remoteOnly')).toBe('true');
    expect(params.get('maxAgeDays')).toBe('30');
    expect(params.get('preset')).toBe('profile');
    expect(params.get('favorite')).toBe('true');
    expect(params.get('discarded')).toBe('only');

    const firstUrl = capture.requestUrl();
    rerender({ filter: { location: '', preset: null } });
    await waitFor(() => {
      expect(capture.requestUrl()).not.toBe(firstUrl);
    });
    const url = capture.requestUrl();
    for (const key of [
      'source',
      'level',
      'location',
      'area',
      'remoteOnly',
      'maxAgeDays',
      'preset',
      'favorite',
      'discarded',
    ]) {
      expect(url).not.toContain(`${key}=`);
    }
  });
});

describe('useJob', () => {
  it('fetches a single job', async () => {
    const { result } = renderHook(() => useJob(1), { wrapper: ApiTestWrapper });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.title).toBe('Frontend Developer');
  });

  it('surfaces an error for a missing job', async () => {
    const { result } = renderHook(() => useJob(99999), {
      wrapper: ApiTestWrapper,
    });
    await waitFor(
      () => {
        expect(result.current.isError).toBe(true);
      },
      { timeout: 8000 },
    );
  });
});

describe('useJobStats', () => {
  it('fetches job statistics', async () => {
    const { result } = renderHook(() => useJobStats(), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const stats: JobStats | undefined = result.current.data;
    expect(stats?.total).toBeGreaterThanOrEqual(4);
  });
});

describe('useCreateJob', () => {
  it('creates a job and invalidates the list', async () => {
    const { result } = renderHook(
      () => ({
        list: useJobs(),
        create: useCreateJob(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.list.isSuccess);
    const before = currentJobs(result.current.list).length;

    result.current.create.mutate({
      source: 'manual',
      url: 'https://jobs.example.com/new',
      title: 'Created Job',
      company: 'Acme',
      location: 'Remote',
      area: 'frontend',
      level: 'mid',
      description: 'desc',
      remote: true,
    });
    await waitForQuerySuccess(() => result.current.create.isSuccess);
    expect(result.current.create.data?.title).toBe('Created Job');

    await waitFor(
      () => {
        expect(currentJobs(result.current.list).length).toBe(before + 1);
      },
      { timeout: 8000 },
    );
  }, 20000);
});

describe('useJobDuplicates', () => {
  it('returns duplicate groups with job id clusters', async () => {
    const { result } = renderHook(() => useJobDuplicates(), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const groups = result.current.data?.groups ?? [];
    for (const group of groups) {
      expect(group.canonicalKey.length).toBeGreaterThan(0);
      expect(group.jobIds.length).toBeGreaterThan(1);
    }
  });
});

describe('useJobSummariesFor', () => {
  it('merges fetched summaries and skips jobs that fail to load', async () => {
    const { result } = renderHook(() => useJobSummariesFor([1, 99999]), {
      wrapper: ApiTestWrapper,
    });
    await waitFor(
      () => {
        expect(result.current.has(1)).toBe(true);
      },
      { timeout: 8000 },
    );
    expect(result.current.has(99999)).toBe(false);
  });
});

describe('useVisibleJobs', () => {
  const base = seedJobs[0];
  if (base === undefined) throw new Error('expected seeded jobs');
  const jobs: Job[] = [
    { ...base, title: 'Frontend Dev', company: 'Acme', location: 'Berlin' },
    { ...base, title: 'Data Eng', company: 'Globex', location: 'Remote' },
  ];

  it('matches a case-insensitive substring in any searchable field', () => {
    const { result } = renderHook(() => useVisibleJobs(jobs, '  ACME '), {});
    expect(result.current?.map((job) => job.company)).toEqual(['Acme']);
  });

  it('returns every job when the search is blank', () => {
    const { result } = renderHook(() => useVisibleJobs(jobs, '   '), {});
    expect(result.current).toHaveLength(2);
  });

  it('returns undefined while the job page is unloaded', () => {
    const { result } = renderHook(() => useVisibleJobs(undefined, 'acme'), {});
    expect(result.current).toBeUndefined();
  });
});
