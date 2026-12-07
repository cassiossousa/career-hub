import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { SalaryBenchmark } from '../types/salaryBenchmark';
import { apiClient } from './client';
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

export function useSalaryBenchmarkJob(
  jobId: number,
  params: SalaryBenchmarkParams = {},
  options?: Omit<UseQueryOptions<SalaryBenchmark>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: [
      SALARY_BENCHMARK_QUERY_KEY,
      'job',
      jobId,
      params.maxAgeDays,
      params.currency,
      params.period,
    ],
    queryFn: async () => {
      const response = await apiClient.get(
        `/api/jobs/${jobId}/salary-benchmark?${benchmarkQueryParams(params)}`,
      );
      return salaryBenchmarkResponseSchema.parse(response.data);
    },
    ...options,
  });
}

export function useSalaryBenchmarkApplication(
  applicationId: number,
  params: SalaryBenchmarkParams = {},
  options?: Omit<UseQueryOptions<SalaryBenchmark>, 'queryKey' | 'queryFn'>,
) {
  return useQuery({
    queryKey: [
      SALARY_BENCHMARK_QUERY_KEY,
      'application',
      applicationId,
      params.maxAgeDays,
      params.currency,
      params.period,
    ],
    queryFn: async () => {
      const response = await apiClient.get(
        `/api/applications/${applicationId}/salary-benchmark?${benchmarkQueryParams(params)}`,
      );
      return salaryBenchmarkResponseSchema.parse(response.data);
    },
    ...options,
  });
}
