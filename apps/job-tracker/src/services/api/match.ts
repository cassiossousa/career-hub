import { type UseQueryOptions, useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';
import { type MatchGaps, matchGapsFor } from '../jobMeta';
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

/** /api/match/rank accepts at most 200 job ids per call (backend MAX_RANK_JOB_IDS). */
export const RANK_JOB_LIMIT = 200;

export interface JobMatchParams {
  algorithm?: MatchAlgorithm | undefined;
  applicationId?: number | undefined;
}

interface RankJobsParams {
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

export interface RankedJobScores {
  /** jobId -> raw match score (0-100), the value shown as "Match NN%". */
  scoreByJobId: Map<number, number>;
  /** jobId -> "what is missing" summary for the same results. */
  gapsByJobId: Map<number, MatchGaps>;
  /** jobId -> position in the backend-sorted results (score + recency bonus). */
  rankOrder: Map<number, number>;
  isPending: boolean;
  isError: boolean;
}

/**
 * Bulk-scores job ids against the portfolio baseline and exposes lookup
 * maps. `rankOrder` preserves the backend ordering, which already includes
 * the bounded posting-recency bonus.
 */
export function useRankedJobScores(rankQuery: {
  data: MatchRankResponse | undefined;
  isPending: boolean;
  isError: boolean;
}): RankedJobScores {
  const { data, isPending, isError } = rankQuery;
  return useMemo(() => {
    const results = data?.results ?? [];
    return {
      scoreByJobId: new Map(
        results.map((entry) => [entry.jobId, entry.result.score]),
      ),
      gapsByJobId: new Map(
        results.map((entry) => [entry.jobId, matchGapsFor(entry.result)]),
      ),
      rankOrder: new Map(results.map((entry, index) => [entry.jobId, index])),
      isPending,
      isError,
    };
  }, [data, isPending, isError]);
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
