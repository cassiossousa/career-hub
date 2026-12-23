import { HttpResponse, http } from 'msw/http';
import { JOB_FILTER_RESULTS } from '../services/types/job';
import { ageInDays } from './mockShared';
import { mockDb } from './mockState';

function ageBucket(days: number): string {
  if (days === Number.POSITIVE_INFINITY) return 'unknown';
  if (days < 1) return '<1d';
  if (days < 7) return '1-7d';
  if (days < 30) return '7-30d';
  return '>30d';
}

function countBy<T>(
  items: readonly T[],
  key: (item: T) => string,
  initial: Record<string, number> = {},
): Record<string, number> {
  const acc = { ...initial };
  for (const item of items) {
    const k = key(item);
    acc[k] = (acc[k] ?? 0) + 1;
  }
  return acc;
}

function jobStats() {
  return {
    total: mockDb.jobs.length,
    bySource: countBy(mockDb.jobs, (j) => j.source),
    byLevel: countBy(mockDb.jobs, (j) => j.level),
    byArea: countBy(mockDb.jobs, (j) => j.area),
    filtered: countBy(
      mockDb.jobs,
      (j) => j.filterResult,
      Object.fromEntries(JOB_FILTER_RESULTS.map((k) => [k, 0])),
    ),
    applicationsByStatus: countBy(mockDb.applications, (a) => a.status),
    jobsByAge: countBy(mockDb.jobs, (j) => ageBucket(ageInDays(j.postedAt))),
  };
}

export const jobStatsHandlers = [
  http.get('/api/jobs/stats', () => HttpResponse.json(jobStats())),
];
