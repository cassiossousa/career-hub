import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type { CoverLetter, CoverLetterUpsert } from '../types/coverLetter';
import {
  deleteJson,
  getJson,
  putJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import { isApiError } from './client';
import { coverLetterResponseSchema } from './schemas/coverLetterSchemas';

const COVER_LETTERS_QUERY_KEY = ['coverLetters'];

function isNotFound(error: unknown): boolean {
  return isApiError(error) && error.code === 'not_found';
}

/** Cover letter for an application; `null` data when none exists yet (404). */
export function useCoverLetter(
  applicationId: number,
  options?: Omit<UseQueryOptions<CoverLetter | null>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [...COVER_LETTERS_QUERY_KEY, applicationId],
    async () => {
      try {
        return await getJson(
          `/api/applications/${applicationId}/cover-letter`,
          coverLetterResponseSchema,
        );
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    options,
  );
}

export function useUpsertCoverLetter(
  applicationId: number,
  options?: Omit<
    UseMutationOptions<CoverLetter, Error, CoverLetterUpsert>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    (data: CoverLetterUpsert) =>
      putJson(
        `/api/applications/${applicationId}/cover-letter`,
        coverLetterResponseSchema,
        data,
      ),
    [[...COVER_LETTERS_QUERY_KEY, applicationId]],
    options,
  );
}

export function useDeleteCoverLetter(
  applicationId: number,
  options?: Omit<UseMutationOptions<void>, 'mutationFn'>,
) {
  return useApiMutation(
    () => deleteJson(`/api/applications/${applicationId}/cover-letter`),
    [[...COVER_LETTERS_QUERY_KEY, applicationId]],
    options,
  );
}
