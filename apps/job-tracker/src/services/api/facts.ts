import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type {
  ProfileFact,
  ProfileFactListPage,
  ProfileFactUpsert,
} from '../types/facts';
import {
  ALL_PAGES_SIZE,
  deleteJson,
  fetchAllPages,
  putJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import {
  profileFactResponseSchema,
  profileFactsResponseSchema,
} from './schemas/factSchemas';

export const PROFILE_FACTS_QUERY_KEY = ['profile-facts'];

/** Fetches every profile fact, paging through the bounded list endpoint. */
export function useProfileFacts(
  options?: Omit<UseQueryOptions<ProfileFactListPage>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    PROFILE_FACTS_QUERY_KEY,
    async () => {
      const { items, total } = await fetchAllPages(
        profileFactsResponseSchema,
        (page) => page.facts,
        (offset) => `/api/facts?limit=${ALL_PAGES_SIZE}&offset=${offset}`,
      );
      return { facts: items, total };
    },
    options,
  );
}

export interface UpsertProfileFactVariables {
  key: string;
  fact: ProfileFactUpsert;
}

export function useUpsertProfileFact(
  options?: Omit<
    UseMutationOptions<ProfileFact, Error, UpsertProfileFactVariables>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    ({ key, fact }: UpsertProfileFactVariables) =>
      putJson(
        `/api/facts/${encodeURIComponent(key)}`,
        profileFactResponseSchema,
        fact,
      ),
    [PROFILE_FACTS_QUERY_KEY],
    options,
  );
}

export function useDeleteProfileFact(
  options?: Omit<UseMutationOptions<void, Error, string>, 'mutationFn'>,
) {
  return useApiMutation(
    (key: string) => deleteJson(`/api/facts/${encodeURIComponent(key)}`),
    [PROFILE_FACTS_QUERY_KEY],
    options,
  );
}
