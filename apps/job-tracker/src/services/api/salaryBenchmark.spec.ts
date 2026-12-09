import { renderHook } from '@testing-library/react';
import { ApiTestWrapper, waitForQuerySuccess } from '../../test/TestUtils';
import { SALARY_CONFIDENCE_TIERS } from '../types/salaryBenchmark';
import {
  useSalaryBenchmarkApplication,
  useSalaryBenchmarkJob,
} from './salaryBenchmark';

describe('salaryBenchmark api', () => {
  it('fetches a job salary benchmark with stats', async () => {
    const { result } = renderHook(() => useSalaryBenchmarkJob(1), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const data = result.current.data;
    if (data === undefined) throw new Error('expected benchmark data');
    expect(data.jobId).toBe(1);
    expect(SALARY_CONFIDENCE_TIERS).toContain(data.confidenceTier);
    expect(data.suggestedCurrency).toMatch(/^[A-Z]{3}$/);
    const stats = data.stats;
    if (stats === null) {
      throw new Error('expected seeded peers to produce benchmark stats');
    }
    expect(stats.sampleSize).toBeGreaterThan(0);
    expect(stats.p25Min).toBeLessThanOrEqual(stats.p50Mid);
    expect(stats.p50Mid).toBeLessThanOrEqual(stats.p75Max);
    expect(data.suggestedMid).toBe(stats.p50Mid);
  });

  it('resolves an application benchmark to its job', async () => {
    // Application 4 belongs to job 6 - hitting /api/jobs/4 instead would
    // resolve jobId 4, so this pins the applications endpoint.
    const { result } = renderHook(() => useSalaryBenchmarkApplication(4), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.jobId).toBe(6);
  });

  it('honors the period query param', async () => {
    const { result } = renderHook(
      () => useSalaryBenchmarkJob(1, { period: 'annual' }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.suggestedPeriod).toBe('annual');
  });
});
