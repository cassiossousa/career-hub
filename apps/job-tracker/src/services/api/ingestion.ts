import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type {
  IngestionRunListPage,
  IngestionRunTrigger,
} from '../types/ingestion';
import { getJson, postJson, useApiMutation, useApiQuery } from './apiFetch';
import { JOB_STATS_QUERY_KEY, JOBS_QUERY_KEY } from './jobs';
import { paginationParams } from './pagination';
import { ingestionRunListResponseSchema } from './schemas/ingestionSchemas';

const INGESTION_RUNS_QUERY_KEY = ['ingestionRuns'];
const INGESTION_RUNS_PAGE_SIZE = 50;

export interface IngestionRunsQueryOptions {
  limit?: number | undefined;
  offset?: number | undefined;
}

export function useIngestionRuns(
  options?: Omit<
    UseQueryOptions<IngestionRunListPage>,
    'queryKey' | 'queryFn'
  > &
    IngestionRunsQueryOptions,
) {
  const {
    limit = INGESTION_RUNS_PAGE_SIZE,
    offset = 0,
    ...queryOptions
  } = options ?? {};
  const params = paginationParams(limit, offset);

  return useApiQuery(
    [...INGESTION_RUNS_QUERY_KEY, limit, offset],
    () =>
      getJson(
        `/api/ingestion/runs?${params.toString()}`,
        ingestionRunListResponseSchema,
      ),
    queryOptions,
  );
}

export function useTriggerIngestionRuns(
  options?: Omit<
    UseMutationOptions<IngestionRunListPage, Error, IngestionRunTrigger>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    (trigger: IngestionRunTrigger) => {
      const body = trigger.source ? { source: trigger.source } : {};
      return postJson(
        '/api/ingestion/runs',
        ingestionRunListResponseSchema,
        body,
      );
    },
    [INGESTION_RUNS_QUERY_KEY, JOBS_QUERY_KEY, JOB_STATS_QUERY_KEY],
    options,
  );
}
