import {
  type UseMutationOptions,
  type UseQueryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { interpolate } from '../../i18n/interpolate';
import type {
  Application,
  ApplicationCreate,
  ApplicationEventListPage,
  ApplicationListPage,
  ApplicationUpdate,
} from '../types/application';
import { apiClient } from './client';
import { JOBS_PAGE_SIZE, type JobSummary, useJobSummariesFor } from './jobs';
import { paginationParams } from './pagination';
import {
  applicationEventsResponseSchema,
  applicationResponseSchema,
  applicationsResponseSchema,
} from './schemas/applicationSchemas';

const APPLICATIONS_QUERY_KEY = ['applications'];

export interface ApplicationsQueryFilter {
  status?: string | undefined;
  jobId?: number | undefined;
  followUp?: 'due' | 'upcoming' | undefined;
  tag?: string | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

function applicationsParams(filter: ApplicationsQueryFilter): URLSearchParams {
  const {
    limit = JOBS_PAGE_SIZE,
    offset = 0,
    status,
    jobId,
    followUp,
    tag,
  } = filter;
  const params = paginationParams(limit, offset);
  const pairs: Array<[string, string | number | undefined]> = [
    ['status', status],
    ['jobId', jobId],
    ['followUp', followUp],
    ['tag', tag],
  ];
  for (const [key, value] of pairs) {
    if (value) params.set(key, String(value));
  }
  return params;
}

export function useApplications(
  filter: ApplicationsQueryFilter = {},
  options?: Omit<UseQueryOptions<ApplicationListPage>, 'queryKey' | 'queryFn'>,
) {
  const params = applicationsParams(filter);

  return useQuery({
    queryKey: [...APPLICATIONS_QUERY_KEY, filter],
    queryFn: async () => {
      const response = await apiClient.get(
        `/api/applications?${params.toString()}`,
      );
      return applicationsResponseSchema.parse(response.data);
    },
    ...options,
  });
}

export function useApplication(
  id: number,
  options?: Omit<UseQueryOptions<Application>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: [...APPLICATIONS_QUERY_KEY, id],
    queryFn: async () => {
      const response = await apiClient.get(`/api/applications/${id}`);
      return applicationResponseSchema.parse(response.data);
    },
    ...options,
  });
}

export function useApplicationEvents(
  applicationId: number,
  options?: Omit<
    UseQueryOptions<ApplicationEventListPage>,
    'queryKey' | 'queryFn'
  >,
) {
  return useQuery({
    queryKey: [...APPLICATIONS_QUERY_KEY, applicationId, 'events'],
    queryFn: async () => {
      const response = await apiClient.get(
        `/api/applications/${applicationId}/events`,
      );
      return applicationEventsResponseSchema.parse(response.data);
    },
    ...options,
  });
}

export function useCreateApplication(
  options?: Omit<
    UseMutationOptions<Application, Error, ApplicationCreate>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ApplicationCreate) => {
      const response = await apiClient.post('/api/applications', data);
      return applicationResponseSchema.parse(response.data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: APPLICATIONS_QUERY_KEY,
      });
    },
    ...options,
  });
}

export function useUpdateApplication(
  options?: Omit<
    UseMutationOptions<
      Application,
      Error,
      { id: number; data: ApplicationUpdate }
    >,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: number;
      data: ApplicationUpdate;
    }) => {
      const response = await apiClient.patch(`/api/applications/${id}`, data);
      return applicationResponseSchema.parse(response.data);
    },
    onSuccess: (_, { id }) => {
      void queryClient.invalidateQueries({
        queryKey: APPLICATIONS_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: [...APPLICATIONS_QUERY_KEY, id],
      });
    },
    ...options,
  });
}

/**
 * Bundles the applications list query, the update mutation, and job-title
 * resolution (with a localized fallback) for tracker views.
 */
export function useApplicationTracker(
  fallbackTemplate: string,
  filter: ApplicationsQueryFilter = {},
) {
  const applicationsQuery = useApplications(filter);
  const updateApplication = useUpdateApplication();
  // The jobs list only covers the first page; fetch summaries for any
  // application job that fell outside it so titles/companies/links resolve.
  const jobIds = useMemo(
    () => applicationsQuery.data?.applications.map((app) => app.jobId) ?? [],
    [applicationsQuery.data],
  );
  const jobSummaries = useJobSummariesFor(jobIds);
  const titleForJob = useCallback(
    (jobId: number) =>
      jobSummaries.get(jobId)?.title ??
      interpolate(fallbackTemplate, { id: String(jobId) }),
    [jobSummaries, fallbackTemplate],
  );
  const companyForJob = useCallback(
    (jobId: number) => jobSummaries.get(jobId)?.company ?? null,
    [jobSummaries],
  );
  const summaryForJob = useCallback(
    (jobId: number): JobSummary | null => jobSummaries.get(jobId) ?? null,
    [jobSummaries],
  );
  return {
    applicationsQuery,
    updateApplication,
    jobSummaries,
    titleForJob,
    companyForJob,
    summaryForJob,
  };
}
