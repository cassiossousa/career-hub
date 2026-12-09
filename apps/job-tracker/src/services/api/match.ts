import { type UseQueryOptions, useQueries } from '@tanstack/react-query';
import {
  MATCH_ALGORITHMS,
  type MatchAlgorithm,
  type MatchResult,
} from '../types/match';
import type { MatchRankResponse } from '../types/tailoring';
import { getJson, postJson, useApiQuery } from './apiFetch';
import {
  matchRankResponseSchema,
  matchResponseSchema,
} from './schemas/matchSchemas';

const MATCH_QUERY_KEY = 'match';

export interface JobMatchParams {
  algorithm?: MatchAlgorithm | undefined;
  applicationId?: number | undefined;
}

export interface RankJobsParams {
  algorithm?: MatchAlgorithm | undefined;
  applicationId?: number | undefined;
  locale?: string | undefined;
}

/** Bulk-scores an explicit set of job ids (API caps at 200); best first. */
export function useRankJobs(
  jobIds: number[],
  params: RankJobsParams = {},
  options?: Omit<UseQueryOptions<MatchRankResponse>, 'queryKey' | 'queryFn'>,
) {
  const algorithm = params.algorithm ?? 'hybrid';

  return useApiQuery(
    [
      MATCH_QUERY_KEY,
      'rank',
      jobIds.join(','),
      algorithm,
      params.applicationId,
      params.locale,
    ],
    () =>
      postJson('/api/match/rank', matchRankResponseSchema, {
        jobIds,
        algorithm,
        applicationId: params.applicationId ?? null,
        locale: params.locale ?? null,
      }),
    options,
  );
}

export interface AlgorithmMatch {
  algorithm: MatchAlgorithm;
  result: MatchResult | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
}

/** Scores one job under every algorithm; per-algorithm failures stay isolated. */
export function useJobMatchAllAlgorithms(
  jobId: number,
  params: Omit<JobMatchParams, 'algorithm'> = {},
) {
  const queries = useQueries({
    queries: MATCH_ALGORITHMS.map((algorithm) => ({
      queryKey: [
        MATCH_QUERY_KEY,
        'job',
        jobId,
        algorithm,
        params.applicationId,
      ],
      queryFn: () => {
        const queryParams = new URLSearchParams({ algorithm });
        if (params.applicationId !== undefined) {
          queryParams.set('applicationId', String(params.applicationId));
        }
        return getJson(
          `/api/jobs/${jobId}/match?${queryParams.toString()}`,
          matchResponseSchema,
        );
      },
    })),
  });

  return MATCH_ALGORITHMS.map((algorithm, index): AlgorithmMatch => {
    const query = queries[index];
    return {
      algorithm,
      result: query?.data,
      isLoading: query?.isLoading === true,
      isError: query?.isError === true,
      error: query?.error,
    };
  });
}
