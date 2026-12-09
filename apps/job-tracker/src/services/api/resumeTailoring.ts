import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type { TailoredResume, TailoringSuggestions } from '../types/tailoring';
import { getJson, postJson, useApiMutation, useApiQuery } from './apiFetch';
import {
  tailoredResumeResponseSchema,
  tailoringSuggestionsResponseSchema,
} from './schemas/tailoringSchemas';

const RESUME_TAILORING_QUERY_KEY = ['resumeTailoring'];

/** Deterministic tailoring guidance for an application's job match - no LLM. */
export function useTailoringSuggestions(
  applicationId: number,
  options?: Omit<UseQueryOptions<TailoringSuggestions>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [...RESUME_TAILORING_QUERY_KEY, 'suggestions', applicationId],
    () =>
      getJson(
        `/api/applications/${applicationId}/tailoring`,
        tailoringSuggestionsResponseSchema,
      ),
    options,
  );
}

/**
 * Opt-in LLM dry-run: returns a preview document + guard report. Nothing is
 * persisted - the human reviews and saves via the normal PUT /resume path.
 */
export function useTailorResume(
  applicationId: number,
  options?: Omit<UseMutationOptions<TailoredResume>, 'mutationFn'>,
) {
  return useApiMutation(
    () =>
      postJson(
        `/api/applications/${applicationId}/resume/tailor`,
        tailoredResumeResponseSchema,
        {},
      ),
    [],
    options,
  );
}
