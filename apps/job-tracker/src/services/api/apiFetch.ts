import {
  type UseMutationOptions,
  type UseQueryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { apiClient, isApiError } from './client';

/** Structural type covering zod schemas and test doubles. */
export interface ResponseParser<T> {
  parse(data: unknown): T;
}

export function getJson<T>(url: string, schema: ResponseParser<T>): Promise<T> {
  return apiClient.get(url).then((response) => schema.parse(response.data));
}

/** GET that resolves to `null` on a 404 `not_found` API error. */
export async function getJsonOrNull<T>(
  url: string,
  schema: ResponseParser<T>,
): Promise<T | null> {
  try {
    return await getJson(url, schema);
  } catch (error) {
    if (isApiError(error) && error.code === 'not_found') return null;
    throw error;
  }
}

export function postJson<T>(
  url: string,
  schema: ResponseParser<T>,
  body?: unknown,
): Promise<T> {
  return apiClient
    .post(url, body)
    .then((response) => schema.parse(response.data));
}

export function putJson<T>(
  url: string,
  schema: ResponseParser<T>,
  body?: unknown,
): Promise<T> {
  return apiClient
    .put(url, body)
    .then((response) => schema.parse(response.data));
}

export function patchJson<T>(
  url: string,
  schema: ResponseParser<T>,
  body?: unknown,
): Promise<T> {
  return apiClient
    .patch(url, body)
    .then((response) => schema.parse(response.data));
}

export function deleteJson(url: string): Promise<void> {
  return apiClient.delete(url).then(() => undefined);
}

/** `useQuery` shorthand for the apiClient + schema.parse idiom. */
export function useApiQuery<T>(
  queryKey: readonly unknown[],
  queryFn: () => Promise<T>,
  options?: Omit<UseQueryOptions<T>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({ queryKey, queryFn, ...options });
}

/**
 * `useMutation` that invalidates query keys on success. `invalidateKeys`
 * may be a static list or derive scoped keys from the variables. A
 * caller-supplied `options.onSuccess` still replaces the invalidation.
 */
export function useApiMutation<TData, TVars>(
  mutationFn: (variables: TVars) => Promise<TData>,
  invalidateKeys:
    | readonly (readonly unknown[])[]
    | ((variables: TVars) => readonly (readonly unknown[])[]),
  options?: Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (_data, variables) => {
      const keys =
        typeof invalidateKeys === 'function'
          ? invalidateKeys(variables)
          : invalidateKeys;
      for (const queryKey of keys) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    ...options,
  });
}

/**
 * Mutation option for batched saves: replaces the invalidation callback so
 * per-mutation cache refreshes are suppressed (the caller invalidates once
 * after every mutation settles).
 */
export const DEFER_INVALIDATION = { onSuccess: () => undefined } as const;

export const ALL_PAGES_SIZE = 200;

/**
 * Pages through a bounded `{ items, total }` list endpoint until every row
 * is collected. `urlFor` receives the current offset.
 */
export async function fetchAllPages<TItem, TPage extends { total: number }>(
  schema: ResponseParser<TPage>,
  itemsOf: (page: TPage) => readonly TItem[],
  urlFor: (offset: number) => string,
): Promise<{ items: TItem[]; total: number }> {
  const items: TItem[] = [];
  let total = Number.POSITIVE_INFINITY;
  while (items.length < total) {
    const page = await getJson(urlFor(items.length), schema);
    const pageItems = itemsOf(page);
    items.push(...pageItems);
    total = page.total;
    if (pageItems.length === 0) break;
  }
  return { items, total };
}
