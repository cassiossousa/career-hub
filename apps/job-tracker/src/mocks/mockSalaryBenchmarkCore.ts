// Pure salary-benchmark computation for MSW mocks: mirrors the backend's
// period normalization, percentile stats, and confidence tiers over the
// seeded job list. No MSW imports - handlers live in mockSalaryBenchmark.ts.

import type { Job, SalaryPeriod } from '../services/types/job';
import type { SalaryBenchmark } from '../services/types/salaryBenchmark';
import { mockDb } from './mockState';

const ANNUAL_FACTOR: Record<SalaryPeriod, number | null> = {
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
  const folded = job.location.toLowerCase();
  return BR_LOCATION_HINTS.some((hint) => folded.includes(hint))
    ? 'BRL'
    : 'USD';
}

function targetPeriod(job: Job, period: SalaryPeriod | null): SalaryPeriod {
  if (period !== null) return period;
  if (job.salaryPeriod !== 'unknown') return job.salaryPeriod;
  return targetCurrency(job, null) === 'BRL' ? 'monthly' : 'annual';
}

interface SalaryPeer {
  job: Job;
  midpoint: number;
}

/** Peer midpoints normalized into the target currency/period, plus the
 * peer jobs themselves for the source breakdown and posted-at range. */
function collectPeers(
  job: Job,
  currency: string,
  period: SalaryPeriod,
  maxAgeDays: number,
): SalaryPeer[] {
  const targetFactor = ANNUAL_FACTOR[period];
  if (targetFactor === null || targetFactor === 0) return [];
  const cutoff = Date.now() - maxAgeDays * 86400000;
  const peers: SalaryPeer[] = [];
  for (const candidate of mockDb.jobs) {
    const sourceFactor = ANNUAL_FACTOR[candidate.salaryPeriod];
    if (
      candidate.id === job.id ||
      candidate.salaryMin === null ||
      candidate.salaryMax === null ||
      sourceFactor === null ||
      candidate.currency !== currency ||
      candidate.postedAt === null ||
      new Date(candidate.postedAt).getTime() < cutoff
    ) {
      continue;
    }
    const annual =
      Math.floor((candidate.salaryMin + candidate.salaryMax) / 2) *
      sourceFactor;
    peers.push({ job: candidate, midpoint: Math.round(annual / targetFactor) });
  }
  return peers;
}

function sourceBreakdown(peers: SalaryPeer[]) {
  const counts = new Map<Job['source'], number>();
  for (const { job: candidate } of peers) {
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
  peers: SalaryPeer[],
  currency: string,
  period: SalaryPeriod,
): SalaryBenchmark['stats'] {
  const sorted = peers.map((p) => p.midpoint).toSorted((a, b) => a - b);
  if (sorted.length === 0) return null;
  const posted = peers
    .map((p) => p.job.postedAt)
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
    sources: sourceBreakdown(peers),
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

export function buildSalaryBenchmark(
  job: Job,
  params: BenchmarkParams,
): SalaryBenchmark {
  const currency = targetCurrency(job, params.currency);
  const period = targetPeriod(job, params.period);
  const peers = collectPeers(job, currency, period, params.maxAgeDays);
  const stats = benchmarkStats(peers, currency, period);
  const sampleSize = peers.length;
  const suggested =
    stats === null
      ? { suggestedMin: null, suggestedMax: null, suggestedMid: null }
      : {
          suggestedMin: stats.p25Min,
          suggestedMax: stats.p75Max,
          suggestedMid: stats.p50Mid,
        };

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
    ...suggested,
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
