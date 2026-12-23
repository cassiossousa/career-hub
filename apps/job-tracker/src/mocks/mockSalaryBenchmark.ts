// MSW handlers for the salary-benchmark endpoints; computation lives in
// mockSalaryBenchmarkCore.ts.
import { HttpResponse, http } from 'msw/http';
import { SALARY_PERIODS, type SalaryPeriod } from '../services/types/job';
import {
  type BenchmarkParams,
  buildSalaryBenchmark,
} from './mockSalaryBenchmarkCore';
import { applicationNotFoundJson, jobNotFoundJson } from './mockShared';
import { mockDb } from './mockState';

function parseBenchmarkParams(url: URL): BenchmarkParams {
  const rawPeriod = url.searchParams.get('period');
  const periods: readonly string[] = SALARY_PERIODS;
  const period = periods.includes(rawPeriod ?? '')
    ? (rawPeriod as SalaryPeriod)
    : null;
  const maxAge = Number(url.searchParams.get('maxAgeDays') ?? '365');
  return {
    currency: url.searchParams.get('currency'),
    period,
    maxAgeDays: Number.isFinite(maxAge) && maxAge > 0 ? maxAge : 365,
  };
}

function benchmarkForJobId(id: unknown, request: Request) {
  const job = mockDb.jobs.find((j) => j.id === Number(id));
  if (job === undefined) return jobNotFoundJson();
  return HttpResponse.json(
    buildSalaryBenchmark(job, parseBenchmarkParams(new URL(request.url))),
  );
}

export const salaryBenchmarkHandlers = [
  http.get('/api/jobs/:id/salary-benchmark', ({ params, request }) =>
    benchmarkForJobId(params.id, request),
  ),
  http.get('/api/applications/:id/salary-benchmark', ({ params, request }) => {
    const application = mockDb.applications.find(
      (a) => a.id === Number(params.id),
    );
    if (application === undefined) return applicationNotFoundJson();
    return benchmarkForJobId(application.jobId, request);
  }),
];
