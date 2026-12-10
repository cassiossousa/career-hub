import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type {
  Interview,
  InterviewCreate,
  InterviewListPage,
} from '../types/interview';
import {
  deleteJson,
  getJson,
  postJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import {
  interviewResponseSchema,
  interviewsResponseSchema,
} from './schemas/interviewSchemas';

const INTERVIEWS_QUERY_KEY = ['interviews'];

export function useInterviews(
  applicationId: number,
  options?: Omit<UseQueryOptions<InterviewListPage>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [...INTERVIEWS_QUERY_KEY, applicationId],
    () =>
      getJson(
        `/api/applications/${applicationId}/interviews`,
        interviewsResponseSchema,
      ),
    options,
  );
}

export function useCreateInterview(
  applicationId: number,
  options?: Omit<
    UseMutationOptions<Interview, Error, InterviewCreate>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    (data: InterviewCreate) =>
      postJson(
        `/api/applications/${applicationId}/interviews`,
        interviewResponseSchema,
        data,
      ),
    [[...INTERVIEWS_QUERY_KEY, applicationId]],
    options,
  );
}

export function useDeleteInterview(
  applicationId: number,
  options?: Omit<UseMutationOptions<void, Error, number>, 'mutationFn'>,
) {
  return useApiMutation(
    (id: number) => deleteJson(`/api/interviews/${id}`),
    [[...INTERVIEWS_QUERY_KEY, applicationId]],
    options,
  );
}
