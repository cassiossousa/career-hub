import type { UseQueryOptions } from '@tanstack/react-query';
import type { SalaryBenchmark } from '../types/salaryBenchmark';
import { getJson, useApiQuery } from './apiFetch';
import { salaryBenchmarkResponseSchema } from './schemas/salaryBenchmarkSchemas';

const SALARY_BENCHMARK_QUERY_KEY = 'salary-benchmark';

export interface SalaryBenchmarkParams {
  maxAgeDays?: number | undefined;
  currency?: string | undefined;
  period?: string | undefined;
}

function benchmarkQueryParams(params: SalaryBenchmarkParams): string {
  const query = new URLSearchParams();
  if (params.maxAgeDays !== undefined) {
    query.set('maxAgeDays', String(params.maxAgeDays));
  }
  if (params.currency !== undefined) {
    query.set('currency', params.currency);
  }
  if (params.period !== undefined) {
    query.set('period', params.period);
  }
  return query.toString();
}

const BENCHMARK_PATHS = {
  job: 'jobs',
  application: 'applications',
} as const;

function useSalaryBenchmark(
  kind: keyof typeof BENCHMARK_PATHS,
  id: number,
  params: SalaryBenchmarkParams,
  options?: Omit<UseQueryOptions<SalaryBenchmark>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [
      SALARY_BENCHMARK_QUERY_KEY,
      kind,
      id,
      params.maxAgeDays,
      params.currency,
      params.period,
    ],
    () =>
      getJson(
        `/api/${BENCHMARK_PATHS[kind]}/${id}/salary-benchmark?${benchmarkQueryParams(params)}`,
        salaryBenchmarkResponseSchema,
      ),
    options,
  );
}

export function useSalaryBenchmarkJob(
  jobId: number,
  params: SalaryBenchmarkParams = {},
  options?: Omit<UseQueryOptions<SalaryBenchmark>, 'queryKey' | 'queryFn'>,
) {
  return useSalaryBenchmark('job', jobId, params, options);
}

export function useSalaryBenchmarkApplication(
  applicationId: number,
  params: SalaryBenchmarkParams = {},
  options?: Omit<UseQueryOptions<SalaryBenchmark>, 'queryKey' | 'queryFn'>,
) {
  return useSalaryBenchmark('application', applicationId, params, options);
}
