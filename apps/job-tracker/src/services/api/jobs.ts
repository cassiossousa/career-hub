import {
  type UseMutationOptions,
  type UseQueryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import { jobMatchesSearch } from '../jobMeta';
import type {
  Job,
  JobCreate,
  JobFilter,
  JobListPage,
  JobStats,
} from '../types/job';
import type { DuplicateGroupList } from '../types/tailoring';
import { apiClient } from './client';
import { paginationParams } from './pagination';
import {
  jobResponseSchema,
  jobStatsResponseSchema,
  jobsResponseSchema,
} from './schemas/jobSchemas';
import { duplicateGroupsResponseSchema } from './schemas/tailoringSchemas';

export const JOBS_PAGE_SIZE = 200;

export const JOBS_QUERY_KEY = ['jobs'];
export const JOB_STATS_QUERY_KEY = ['jobStats'];
const JOB_DUPLICATES_QUERY_KEY = ['jobDuplicates'];

export interface JobsQueryOptions {
  limit?: number | undefined;
  offset?: number | undefined;
}

function paramText(
  value: string | number | boolean | null | undefined,
): string | null {
  if (value === undefined || value === null || value === '') return null;
  return String(value);
}

function jobsParams(
  filter: JobFilter,
  limit: number,
  offset: number,
): URLSearchParams {
  const params = paginationParams(limit, offset);
  const pairs: Array<[string, JobFilter[keyof JobFilter]]> = [
    ['source', filter.source],
    ['level', filter.level],
    ['location', filter.location],
    ['area', filter.area],
    ['remoteOnly', filter.remoteOnly],
    ['maxAgeDays', filter.maxAgeDays],
    ['preset', filter.preset],
  ];
  for (const [key, value] of pairs) {
    const text = paramText(value);
    if (text !== null) params.set(key, text);
  }
  return params;
}

export function useJobs(
  filter: JobFilter = {},
  options?: Omit<UseQueryOptions<JobListPage>, 'queryKey' | 'queryFn'> &
    JobsQueryOptions,
) {
  const { limit = JOBS_PAGE_SIZE, offset = 0, ...queryOptions } = options ?? {};
  const params = jobsParams(filter, limit, offset);

  return useQuery({
    queryKey: [...JOBS_QUERY_KEY, filter, limit, offset],
    queryFn: async () => {
      const response = await apiClient.get(`/api/jobs?${params.toString()}`);
      return jobsResponseSchema.parse(response.data);
    },
    ...queryOptions,
  });
}

async function fetchJob(id: number): Promise<Job> {
  const response = await apiClient.get(`/api/jobs/${id}`);
  return jobResponseSchema.parse(response.data);
}

export function useJob(
  id: number,
  options?: Omit<UseQueryOptions<Job>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: [...JOBS_QUERY_KEY, id],
    queryFn: () => fetchJob(id),
    ...options,
  });
}

/** Likely-duplicate posting clusters across sources (fuzzy, server-side). */
export function useJobDuplicates(
  options?: Omit<UseQueryOptions<DuplicateGroupList>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: JOB_DUPLICATES_QUERY_KEY,
    queryFn: async () => {
      const response = await apiClient.get('/api/jobs/duplicates');
      return duplicateGroupsResponseSchema.parse(response.data);
    },
    ...options,
  });
}

export function useJobStats(
  options?: Omit<UseQueryOptions<JobStats>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: JOB_STATS_QUERY_KEY,
    queryFn: async () => {
      const response = await apiClient.get('/api/jobs/stats');
      return jobStatsResponseSchema.parse(response.data);
    },
    ...options,
  });
}

export function useCreateJob(
  options?: Omit<UseMutationOptions<Job, Error, JobCreate>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: JobCreate) => {
      const response = await apiClient.post('/api/jobs', data);
      return jobResponseSchema.parse(response.data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: JOB_STATS_QUERY_KEY });
    },
    ...options,
  });
}

export interface JobSummary {
  title: string;
  company: string;
}

export function useJobSummaries(): Map<number, JobSummary> {
  const { data } = useJobs();
  return useMemo(
    () =>
      new Map(
        data?.jobs.map((job) => [
          job.id,
          { title: job.title, company: job.company },
        ]) ?? [],
      ),
    [data],
  );
}

/**
 * Job summaries for an explicit id set. `useJobs` only returns the first
 * page (JOBS_PAGE_SIZE), so ids outside it are fetched individually via
 * `useQueries` - applications must never lose their job link just because
 * the job fell off the first page.
 */
export function useJobSummariesFor(
  jobIds: readonly number[],
): Map<number, JobSummary> {
  const summaries = useJobSummaries();
  const missing = useMemo(
    () => [...new Set(jobIds)].filter((id) => !summaries.has(id)),
    [jobIds, summaries],
  );
  const queries = useQueries({
    queries: missing.map((id) => ({
      queryKey: [...JOBS_QUERY_KEY, id],
      queryFn: () => fetchJob(id),
    })),
  });
  return useMemo(() => {
    const merged = new Map(summaries);
    queries.forEach((query, index) => {
      const id = missing[index];
      const job = query.data;
      if (id !== undefined && job !== undefined) {
        merged.set(id, { title: job.title, company: job.company });
      }
    });
    return merged;
  }, [summaries, queries, missing]);
}

/** Client-side title/company/location search over a fetched job page. */
export function useVisibleJobs(
  jobs: JobListPage['jobs'] | undefined,
  search: string | undefined,
): Job[] | undefined {
  const query = search?.trim().toLowerCase() ?? '';
  return useMemo(
    () => jobs?.filter((job) => jobMatchesSearch(job, query)),
    [jobs, query],
  );
}
