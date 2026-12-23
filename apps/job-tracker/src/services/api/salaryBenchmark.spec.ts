import { renderHook } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';
import { buildSalaryBenchmark } from '../../mocks/mockSalaryBenchmarkCore';
import { mockDb } from '../../mocks/mockState';
import { server } from '../../mocks/server';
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

  it('sends every provided benchmark param and omits the rest', async () => {
    const job = mockDb.jobs.find((j) => j.id === 1);
    if (job === undefined) throw new Error('expected seeded job 1');
    const canned = buildSalaryBenchmark(job, {
      currency: null,
      period: null,
      maxAgeDays: 365,
    });
    const requestedUrls: string[] = [];
    server.use(
      http.get('/api/jobs/:id/salary-benchmark', ({ request }) => {
        requestedUrls.push(request.url);
        return HttpResponse.json(canned);
      }),
    );

    const { result } = renderHook(
      () =>
        useSalaryBenchmarkJob(1, {
          maxAgeDays: 30,
          currency: 'USD',
          period: 'annual',
        }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);
    const fullUrl = requestedUrls.at(-1) ?? '';
    expect(fullUrl).toContain('maxAgeDays=30');
    expect(fullUrl).toContain('currency=USD');
    expect(fullUrl).toContain('period=annual');

    const { result: bare } = renderHook(() => useSalaryBenchmarkJob(2), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => bare.current.isSuccess);
    const bareUrl = requestedUrls.at(-1) ?? '';
    expect(bareUrl).not.toContain('maxAgeDays=');
    expect(bareUrl).not.toContain('currency=');
    expect(bareUrl).not.toContain('period=');
  });

  it('caches each benchmark under its own key', async () => {
    const { result } = renderHook(
      () => ({
        annual: useSalaryBenchmarkJob(1, { period: 'annual' }),
        bare: useSalaryBenchmarkJob(2),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () => result.current.annual.isSuccess && result.current.bare.isSuccess,
    );
    expect(result.current.annual.data?.jobId).toBe(1);
    expect(result.current.bare.data?.jobId).toBe(2);
  });

  it('hits the applications endpoint for application benchmarks', async () => {
    const requestedUrls: string[] = [];
    server.use(
      http.get('/api/applications/:id/salary-benchmark', ({ request }) => {
        requestedUrls.push(request.url);
        const application = mockDb.applications.find((a) => a.id === 4);
        if (application === undefined) {
          return HttpResponse.json({ error: 'missing' }, { status: 404 });
        }
        const job = mockDb.jobs.find((j) => j.id === application.jobId);
        if (job === undefined) {
          return HttpResponse.json({ error: 'missing' }, { status: 404 });
        }
        return HttpResponse.json(
          buildSalaryBenchmark(job, {
            currency: null,
            period: null,
            maxAgeDays: 365,
          }),
        );
      }),
    );
    const { result } = renderHook(() => useSalaryBenchmarkApplication(4), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(requestedUrls.at(-1) ?? '').toContain('/api/applications/4/');
  });
});
