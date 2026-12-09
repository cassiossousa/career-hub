import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type { CoverLetter, CoverLetterUpsert } from '../types/coverLetter';
import {
  deleteJson,
  getJsonOrNull,
  putJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import { coverLetterResponseSchema } from './schemas/coverLetterSchemas';

const COVER_LETTERS_QUERY_KEY = ['coverLetters'];

/** Cover letter for an application; `null` data when none exists yet (404). */
export function useCoverLetter(
  applicationId: number,
  options?: Omit<UseQueryOptions<CoverLetter | null>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [...COVER_LETTERS_QUERY_KEY, applicationId],
    () =>
      getJsonOrNull(
        `/api/applications/${applicationId}/cover-letter`,
        coverLetterResponseSchema,
      ),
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
