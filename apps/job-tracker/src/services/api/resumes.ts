import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type { Resume, ResumeDocument } from '../types/resume';
import { getJson, putJson, useApiMutation, useApiQuery } from './apiFetch';
import { isApiError } from './client';
import { resumeResponseSchema } from './schemas/resumeSchemas';

const RESUMES_QUERY_KEY = ['resumes'];

function isNotFound(error: unknown): boolean {
  return isApiError(error) && error.code === 'not_found';
}

/** Resume owned by an application; `null` data when none exists yet (404). */
export function useApplicationResume(
  applicationId: number,
  options?: Omit<UseQueryOptions<Resume | null>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [...RESUMES_QUERY_KEY, 'application', applicationId],
    async () => {
      try {
        return await getJson(
          `/api/applications/${applicationId}/resume`,
          resumeResponseSchema,
        );
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    options,
  );
}

export function useUpsertApplicationResume(
  applicationId: number,
  options?: Omit<
    UseMutationOptions<Resume, Error, ResumeDocument>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    (data: ResumeDocument) =>
      putJson(
        `/api/applications/${applicationId}/resume`,
        resumeResponseSchema,
        data,
      ),
    [[...RESUMES_QUERY_KEY, 'application', applicationId]],
    options,
  );
}
