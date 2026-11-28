import { renderHook } from '@testing-library/react';
import { ApiTestWrapper, waitForQuerySuccess } from '../../test/TestUtils';
import { MATCH_ALGORITHMS } from '../types/match';
import {
  useApplicationMatch,
  useJobMatch,
  useJobMatchAllAlgorithms,
  useRankJobs,
} from './match';

describe('match api', () => {
  it('scores a job against the portfolio baseline', async () => {
    const { result } = renderHook(() => useJobMatch(1), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const data = result.current.data;
    expect(data?.baseline.kind).toBe('portfolio');
    expect(data?.algorithm).toBe('hybrid');
    expect(data?.score).toBeGreaterThanOrEqual(0);
    expect(data?.score).toBeLessThanOrEqual(100);
  });

  it('uses the application resume as baseline when applicationId is set', async () => {
    const { result } = renderHook(
      () => useJobMatch(1, { applicationId: 1, algorithm: 'keyword' }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.baseline.kind).toBe('resume');
    expect(result.current.data?.baseline.applicationId).toBe(1);
    expect(result.current.data?.algorithm).toBe('keyword');
  });

  it('scores an application match', async () => {
    const { result } = renderHook(() => useApplicationMatch(1), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.baseline.kind).toBe('resume');
    expect(result.current.data?.baseline.applicationId).toBe(1);
  });

  it('scores a job under every algorithm', async () => {
    const { result } = renderHook(() => useJobMatchAllAlgorithms(1), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() =>
      result.current.every((entry) => entry.result !== undefined),
    );
    expect(result.current.map((entry) => entry.algorithm)).toEqual([
      ...MATCH_ALGORITHMS,
    ]);
    for (const entry of result.current) {
      expect(entry.result?.score).toBeGreaterThanOrEqual(0);
      expect(entry.isError).toBe(false);
    }
  });

  it('ranks an explicit set of job ids best-first', async () => {
    const { result } = renderHook(() => useRankJobs([1, 2, 3]), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const results = result.current.data?.results ?? [];
    expect(results.map((entry) => entry.jobId).toSorted()).toEqual([1, 2, 3]);
    const scores = results.map((entry) => entry.result.score);
    expect([...scores].toSorted((a, b) => b - a)).toEqual(scores);
    for (const entry of results) {
      expect(entry.result.score).toBeGreaterThanOrEqual(0);
      expect(entry.result.score).toBeLessThanOrEqual(100);
    }
  });

  it('passes the application baseline through rank requests', async () => {
    const { result } = renderHook(
      () => useRankJobs([1], { applicationId: 1, algorithm: 'keyword' }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.results[0]?.result.baseline.kind).toBe(
      'resume',
    );
    expect(result.current.data?.results[0]?.result.algorithm).toBe('keyword');
  });

  it('surfaces an error for an unknown job', async () => {
    const { result } = renderHook(() => useJobMatch(99999), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isError);
    expect(result.current.isSuccess).toBe(false);
  });
});
