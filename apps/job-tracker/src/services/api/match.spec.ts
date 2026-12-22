import { renderHook } from '@testing-library/react';
import { ApiTestWrapper, waitForQuerySuccess } from '../../test/TestUtils';
import { MATCH_ALGORITHMS } from '../types/match';
import {
  useJobMatchAllAlgorithms,
  useRankedJobScores,
  useRankJobs,
} from './match';

describe('match api', () => {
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
      expect(entry.result?.algorithm).toBe(entry.algorithm);
      expect(entry.isError).toBe(false);
    }
  });

  it('passes applicationId through to per-algorithm requests', async () => {
    const { result } = renderHook(
      () => useJobMatchAllAlgorithms(1, { applicationId: 1 }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() =>
      result.current.every((entry) => entry.result !== undefined),
    );
    for (const entry of result.current) {
      expect(entry.result?.baseline.kind).toBe('resume');
    }
  });

  it('reports per-algorithm errors for a missing job', async () => {
    const { result } = renderHook(() => useJobMatchAllAlgorithms(99999), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() =>
      result.current.every((entry) => entry.isError),
    );
    for (const entry of result.current) {
      expect(entry.result).toBeUndefined();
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
      expect(entry.result.algorithm).toBe('hybrid');
    }
  });

  it('keeps rank queries distinct for id lists that join to the same string', async () => {
    const { result } = renderHook(
      () => ({ pair: useRankJobs([1, 2]), single: useRankJobs([12]) }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.pair.isSuccess);
    await waitForQuerySuccess(() => result.current.single.isSuccess);
    expect(
      result.current.pair.data?.results.map((r) => r.jobId).toSorted(),
    ).toEqual([1, 2]);
    expect(result.current.single.data?.results.map((r) => r.jobId)).toEqual([
      12,
    ]);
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

  it('exposes per-job match gaps alongside scores', async () => {
    const { result } = renderHook(
      () => {
        const rankQuery = useRankJobs([1, 2]);
        return { rankQuery, ranked: useRankedJobScores(rankQuery) };
      },
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.rankQuery.isSuccess);
    const { scoreByJobId, gapsByJobId } = result.current.ranked;
    expect(scoreByJobId.size).toBeGreaterThan(0);
    expect(gapsByJobId.size).toBe(scoreByJobId.size);
    for (const gaps of gapsByJobId.values()) {
      expect(Array.isArray(gaps.missingTerms)).toBe(true);
      expect(gaps.unmetCount).toBeGreaterThanOrEqual(0);
    }
  });

  it('caches rank results per job id set', async () => {
    const { result } = renderHook(
      () => ({ one: useRankJobs([1]), two: useRankJobs([2]) }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.one.isSuccess);
    await waitForQuerySuccess(() => result.current.two.isSuccess);
    expect(result.current.one.data?.results.map((r) => r.jobId)).toEqual([1]);
    expect(result.current.two.data?.results.map((r) => r.jobId)).toEqual([2]);
  });
});
