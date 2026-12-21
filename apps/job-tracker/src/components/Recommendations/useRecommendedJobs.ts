import { useMemo } from 'react';
import {
  RANK_JOB_LIMIT,
  useRankedJobScores,
  useRankJobs,
} from '../../services/api/match';
import type { Job } from '../../services/types/job';

const RECOMMENDED_JOBS_LIMIT = 5;

export interface RecommendedJob {
  job: Job;
  /** Raw 0-100 match score; undefined only on the unranked fallback path. */
  matchScore: number | undefined;
}

export type RecommendedJobsResult =
  | { kind: 'loading' }
  | { kind: 'list'; jobs: RecommendedJob[] }
  | { kind: 'empty'; belowFloor: boolean };

/**
 * Ranks the visible jobs against the portfolio baseline via /api/match/rank.
 * The backend result order already folds in the bounded recency bonus; the
 * minimum-score floor deliberately applies to the raw score (the displayed
 * Match %) instead. Any ranking failure degrades to the plain recency list.
 */
export function useRecommendedJobs(
  visibleJobs: Job[] | undefined,
  minScore: number | null,
): RecommendedJobsResult {
  const rankIds = useMemo(
    () => (visibleJobs ?? []).map((job) => job.id).slice(0, RANK_JOB_LIMIT),
    [visibleJobs],
  );
  const rankEnabled = visibleJobs !== undefined && rankIds.length > 0;
  const rankQuery = useRankJobs(rankIds, {}, { enabled: rankEnabled });
  const { scoreByJobId, rankOrder, isPending } = useRankedJobScores(rankQuery);

  return useMemo(() => {
    if (visibleJobs === undefined) return { kind: 'loading' };
    if (visibleJobs.length === 0) {
      return { kind: 'empty', belowFloor: false };
    }
    // A disabled rank query stays pending forever; only real fetches gate here.
    if (isPending) return { kind: 'loading' };
    // A failed or empty rank response leaves no scores to sort by.
    if (scoreByJobId.size === 0) {
      return {
        kind: 'list',
        jobs: visibleJobs
          .slice(0, RECOMMENDED_JOBS_LIMIT)
          .map((job) => ({ job, matchScore: undefined })),
      };
    }
    const jobs = visibleJobs
      .filter((job) => rankOrder.has(job.id))
      .toSorted(
        (a, b) => (rankOrder.get(a.id) ?? 0) - (rankOrder.get(b.id) ?? 0),
      )
      .map((job) => ({ job, matchScore: scoreByJobId.get(job.id) }))
      .filter(
        (entry) => minScore === null || (entry.matchScore ?? 0) >= minScore,
      )
      .slice(0, RECOMMENDED_JOBS_LIMIT);
    if (jobs.length === 0) {
      return { kind: 'empty', belowFloor: minScore !== null };
    }
    return { kind: 'list', jobs };
  }, [visibleJobs, minScore, isPending, scoreByJobId, rankOrder]);
}
