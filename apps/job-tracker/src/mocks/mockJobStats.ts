import { HttpResponse, http } from 'msw';
import type { Job } from '../services/types/job';
import { ageInDays } from './mockShared';
import { mockDb } from './mockState';

function ageBucket(days: number): string {
  if (days === Number.POSITIVE_INFINITY) return 'unknown';
  if (days < 1) return '<1d';
  if (days < 7) return '1-7d';
  if (days < 30) return '7-30d';
  return '>30d';
}

function increment(acc: Record<string, number>, key: string) {
  acc[key] = (acc[key] ?? 0) + 1;
}

function countByKey(
  items: readonly Job[],
  key: (job: Job) => string,
): Record<string, number> {
  const acc: Record<string, number> = {};
  for (const item of items) increment(acc, key(item));
  return acc;
}

function countByFilterResult(): Record<string, number> {
  const acc: Record<string, number> = {
    unevaluated: 0,
    passed: 0,
    filtered_level: 0,
    filtered_location: 0,
    filtered_area: 0,
    filtered_remote: 0,
    filtered_age: 0,
  };
  for (const job of mockDb.jobs) increment(acc, job.filterResult);
  return acc;
}

function jobsByAgeBucket(): Record<string, number> {
  const acc: Record<string, number> = {};
  for (const job of mockDb.jobs) {
    increment(acc, ageBucket(ageInDays(job.postedAt)));
  }
  return acc;
}

function applicationsByStatusCount(): Record<string, number> {
  const acc: Record<string, number> = {};
  for (const app of mockDb.applications) increment(acc, app.status);
  return acc;
}

function jobStats() {
  return {
    total: mockDb.jobs.length,
    bySource: countByKey(mockDb.jobs, (j) => j.source),
    byLevel: countByKey(mockDb.jobs, (j) => j.level),
    byArea: countByKey(mockDb.jobs, (j) => j.area),
    filtered: countByFilterResult(),
    applicationsByStatus: applicationsByStatusCount(),
    jobsByAge: jobsByAgeBucket(),
  };
}

export const jobStatsHandlers = [
  http.get('/api/jobs/stats', () => HttpResponse.json(jobStats())),
];
