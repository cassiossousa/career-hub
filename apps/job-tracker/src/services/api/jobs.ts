import {
  type UseMutationOptions,
  type UseQueryOptions,
  useQueries,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import type {
  Job,
  JobCreate,
  JobFilter,
  JobListPage,
  JobStats,
} from '../types/job';
import type { DuplicateGroupList } from '../types/tailoring';
import { getJson, postJson, useApiMutation, useApiQuery } from './apiFetch';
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

  return useApiQuery(
    [...JOBS_QUERY_KEY, filter, limit, offset],
    () => getJson(`/api/jobs?${params.toString()}`, jobsResponseSchema),
    queryOptions,
  );
}

function fetchJob(id: number): Promise<Job> {
  return getJson(`/api/jobs/${id}`, jobResponseSchema);
}

export function useJob(
  id: number,
  options?: Omit<UseQueryOptions<Job>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery([...JOBS_QUERY_KEY, id], () => fetchJob(id), options);
}

/** Likely-duplicate posting clusters across sources (fuzzy, server-side). */
export function useJobDuplicates(
  options?: Omit<UseQueryOptions<DuplicateGroupList>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    JOB_DUPLICATES_QUERY_KEY,
    () => getJson('/api/jobs/duplicates', duplicateGroupsResponseSchema),
    options,
  );
}

export function useJobStats(
  options?: Omit<UseQueryOptions<JobStats>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    JOB_STATS_QUERY_KEY,
    () => getJson('/api/jobs/stats', jobStatsResponseSchema),
    options,
  );
}

export function useCreateJob(
  options?: Omit<UseMutationOptions<Job, Error, JobCreate>, 'mutationFn'>,
) {
  return useApiMutation(
    (data: JobCreate) => postJson('/api/jobs', jobResponseSchema, data),
    [JOBS_QUERY_KEY, JOB_STATS_QUERY_KEY],
    options,
  );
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

function jobMatchesSearch(
  job: Pick<Job, 'title' | 'company' | 'location'>,
  query: string,
): boolean {
  if (query === '') return true;
  return [job.title, job.company, job.location].some((field) =>
    field.toLowerCase().includes(query),
  );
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
