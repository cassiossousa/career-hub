import { renderHook } from '@testing-library/react';
import { resetMockData } from '../../mocks/mockState';
import {
  ApiTestWrapper,
  fetchProbeCount,
  mockFetchProbe,
  useFetchProbe,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import {
  useDeleteProfileFact,
  useProfileFacts,
  useUpsertProfileFact,
} from './facts';

const SPEC_FACT = {
  key: 'spec_fact',
  fact: { category: 'logistics' as const, value: 'Hybrid three days' },
};

describe('profile facts api', () => {
  beforeEach(() => {
    resetMockData();
    mockFetchProbe();
  });

  it('upsert and delete refresh only the facts list', async () => {
    const { result } = renderHook(
      () => ({
        facts: useProfileFacts(),
        upsert: useUpsertProfileFact(),
        remove: useDeleteProfileFact(),
        probe: useFetchProbe(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () => result.current.facts.isSuccess && result.current.probe.isSuccess,
    );
    const seeded = result.current.facts.data?.facts.length ?? 0;

    result.current.upsert.mutate(SPEC_FACT);
    await waitForQuerySuccess(() => result.current.upsert.isSuccess);
    await waitForQuerySuccess(
      () => result.current.facts.data?.facts.length === seeded + 1,
    );
    expect(
      result.current.facts.data?.facts.some((f) => f.key === SPEC_FACT.key),
    ).toBe(true);
    expect(fetchProbeCount()).toBe(1);

    result.current.remove.mutate(SPEC_FACT.key);
    await waitForQuerySuccess(() => result.current.remove.isSuccess);
    await waitForQuerySuccess(
      () => result.current.facts.data?.facts.length === seeded,
    );
    expect(
      result.current.facts.data?.facts.some((f) => f.key === SPEC_FACT.key),
    ).toBe(false);
    expect(fetchProbeCount()).toBe(1);
  });
});
