// Pure salary-benchmark computation for MSW mocks: mirrors the backend's
// period normalization, percentile stats, and confidence tiers over the
// seeded job list. No MSW imports - handlers live in mockSalaryBenchmark.ts.

import type { Job, SalaryPeriod } from '../services/types/job';
import type { SalaryBenchmark } from '../services/types/salaryBenchmark';
import { mockDb } from './mockState';

const PERIOD_TO_ANNUAL: Record<SalaryPeriod, number | null> = {
  annual: 1,
  monthly: 12,
  hourly: 2080,
  unknown: null,
};

const BR_LOCATION_HINTS = [
  'brasil',
  'brazil',
  'br,',
  'salvador',
  'paulo',
  'rio ',
  'curitiba',
  'recife',
];

export interface BenchmarkParams {
  currency: string | null;
  period: SalaryPeriod | null;
  maxAgeDays: number;
}

function locationBucket(location: string): string {
  const folded = location.toLowerCase();
  return BR_LOCATION_HINTS.some((hint) => folded.includes(hint))
    ? 'br'
    : 'other';
}

function toAnnual(value: number, period: SalaryPeriod): number | null {
  const factor = PERIOD_TO_ANNUAL[period];
  return factor === null ? null : value * factor;
}

function fromAnnual(value: number, period: SalaryPeriod): number | null {
  const factor = PERIOD_TO_ANNUAL[period];
  if (factor === null || factor === 0) return null;
  return Math.round(value / factor);
}

function percentile(sorted: number[], q: number): number {
  if (sorted.length === 1) return sorted[0] ?? 0;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.min(lower + 1, sorted.length - 1);
  const fraction = position - lower;
  const low = sorted[lower] ?? 0;
  const high = sorted[upper] ?? 0;
  return Math.round(low + (high - low) * fraction);
}

function targetCurrency(job: Job, override: string | null): string {
  if (override !== null) return override.toUpperCase();
  if (job.salaryMin !== null || job.salaryMax !== null) return job.currency;
  return locationBucket(job.location) === 'br' ? 'BRL' : 'USD';
}

function targetPeriod(job: Job, period: SalaryPeriod | null): SalaryPeriod {
  if (period !== null) return period;
  if (job.salaryPeriod !== 'unknown') return job.salaryPeriod;
  return targetCurrency(job, null) === 'BRL' ? 'monthly' : 'annual';
}

function normalizedMidpoint(
  candidate: Job,
  currency: string,
  period: SalaryPeriod,
): number | null {
  if (
    candidate.salaryMin === null ||
    candidate.salaryMax === null ||
    candidate.salaryPeriod === 'unknown' ||
    candidate.currency !== currency
  ) {
    return null;
  }
  const mid = Math.floor((candidate.salaryMin + candidate.salaryMax) / 2);
  const annual = toAnnual(mid, candidate.salaryPeriod);
  return annual === null ? null : fromAnnual(annual, period);
}

function hasSalaryBounds(candidate: Job): boolean {
  return candidate.salaryMin !== null && candidate.salaryMax !== null;
}

function isRecentSalaryPeer(
  candidate: Job,
  targetId: number,
  cutoff: number,
): boolean {
  return (
    candidate.id !== targetId &&
    hasSalaryBounds(candidate) &&
    candidate.postedAt !== null &&
    new Date(candidate.postedAt).getTime() >= cutoff
  );
}

function peerCandidates(
  job: Job,
  currency: string,
  period: SalaryPeriod,
  maxAgeDays: number,
): { midpoints: number[]; counted: Job[] } {
  const cutoff = Date.now() - maxAgeDays * 86400000;
  const peers = mockDb.jobs.filter((c) =>
    isRecentSalaryPeer(c, job.id, cutoff),
  );
  const midpoints: number[] = [];
  const counted: Job[] = [];
  for (const candidate of peers) {
    const mid = normalizedMidpoint(candidate, currency, period);
    if (mid !== null) {
      midpoints.push(mid);
      counted.push(candidate);
    }
  }
  return { midpoints, counted };
}

function sourceBreakdown(counted: Job[]) {
  const counts = new Map<Job['source'], number>();
  for (const candidate of counted) {
    counts.set(candidate.source, (counts.get(candidate.source) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([source, count]) => ({ source, count }))
    .toSorted((a, b) =>
      b.count === a.count
        ? a.source.localeCompare(b.source)
        : b.count - a.count,
    );
}

function benchmarkStats(
  sorted: number[],
  counted: Job[],
  currency: string,
  period: SalaryPeriod,
): SalaryBenchmark['stats'] {
  if (sorted.length === 0) return null;
  const posted = counted
    .map((c) => c.postedAt)
    .filter((p): p is string => p !== null)
    .toSorted((a, b) => a.localeCompare(b));
  const mean =
    Math.round((sorted.reduce((sum, v) => sum + v, 0) / sorted.length) * 100) /
    100;
  return {
    sampleSize: sorted.length,
    currency,
    period,
    p25Min: percentile(sorted, 0.25),
    p50Mid: percentile(sorted, 0.5),
    p75Max: percentile(sorted, 0.75),
    observedMin: sorted[0] ?? 0,
    observedMax: sorted[sorted.length - 1] ?? 0,
    meanMid: mean,
    sources: sourceBreakdown(counted),
    newestPostedAt: posted[posted.length - 1] ?? null,
    oldestPostedAt: posted[0] ?? null,
  };
}

function confidenceTier(sampleSize: number): SalaryBenchmark['confidenceTier'] {
  if (sampleSize >= 10) return 'high';
  if (sampleSize >= 4) return 'medium';
  if (sampleSize >= 1) return 'low';
  return 'none';
}

function suggestedFields(stats: SalaryBenchmark['stats']) {
  return stats === null
    ? { suggestedMin: null, suggestedMax: null, suggestedMid: null }
    : {
        suggestedMin: stats.p25Min,
        suggestedMax: stats.p75Max,
        suggestedMid: stats.p50Mid,
      };
}

export function buildSalaryBenchmark(
  job: Job,
  params: BenchmarkParams,
): SalaryBenchmark {
  const currency = targetCurrency(job, params.currency);
  const period = targetPeriod(job, params.period);
  const { midpoints, counted } = peerCandidates(
    job,
    currency,
    period,
    params.maxAgeDays,
  );
  const sorted = midpoints.toSorted((a, b) => a - b);
  const stats = benchmarkStats(sorted, counted, currency, period);
  const sampleSize = sorted.length;

  return {
    jobId: job.id,
    jobTitle: job.title,
    jobCompany: job.company,
    jobArea: job.area,
    jobLevel: job.level,
    jobLocation: job.location,
    jobRemote: job.remote,
    jobCurrency: job.currency,
    jobSalaryMin: job.salaryMin,
    jobSalaryMax: job.salaryMax,
    jobSalaryPeriod: job.salaryPeriod,
    ...suggestedFields(stats),
    suggestedCurrency: currency,
    suggestedPeriod: period,
    confidenceTier: confidenceTier(sampleSize),
    rationale:
      stats === null
        ? 'No salary-disclosed peer postings matched this role in the window.'
        : `Based on ${sampleSize} disclosed salary midpoint(s) normalized to ${currency} ${period}.`,
    stats,
    generatedAt: new Date().toISOString(),
  };
}
