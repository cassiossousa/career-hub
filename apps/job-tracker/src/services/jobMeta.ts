import type { Job } from './types/job';
import type { MatchResult } from './types/match';

/** @internal Days after which a job posting is considered stale; specs assert the threshold through it. */
export const JOB_STALE_AFTER_DAYS = 14;

const renderedAtMs = Date.now();

export function isJobStale(job: Job): boolean {
  if (!job.lastSeenAt) return false;
  const ageMs = renderedAtMs - new Date(job.lastSeenAt).getTime();
  return ageMs > JOB_STALE_AFTER_DAYS * 86400000;
}

export function hasExplicitSalaryRange(job: Job): boolean {
  const { salaryMin, salaryMax } = job;
  return salaryMin !== null && salaryMax !== null && salaryMin !== salaryMax;
}

export function formatJobSalary(job: Job): string | null {
  const { salaryMin, salaryMax, currency } = job;
  const format = (value: number) => `${currency} ${value.toLocaleString()}`;
  if (salaryMin !== null && salaryMax !== null) {
    return salaryMin === salaryMax
      ? format(salaryMin)
      : `${format(salaryMin)} - ${format(salaryMax)}`;
  }
  const value = salaryMin ?? salaryMax;
  return value === null ? null : format(value);
}

export function matchScoreColor(
  score: number,
): 'success' | 'warning' | 'error' {
  if (score >= 80) return 'success';
  if (score >= 50) return 'warning';
  return 'error';
}

export interface MatchGaps {
  /** Deduped keywords the baseline does not cover, in result order. */
  missingTerms: string[];
  /** Requirements the baseline does not satisfy. */
  unmetCount: number;
}

/** Compact "what is missing" summary for list surfaces; detail keeps the full breakdown. */
export function matchGapsFor(result: MatchResult): MatchGaps {
  return {
    missingTerms: [...new Set(result.missingTerms)],
    unmetCount: result.requirements.filter((req) => !req.matched).length,
  };
}
