import { renderHook } from '@testing-library/react';
import { mockDb, resetMockData } from '../../mocks/mockState';
import {
  ApiTestWrapper,
  fetchProbeCount,
  mockFetchProbe,
  useFetchProbe,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import {
  useCreateInterview,
  useDeleteInterview,
  useInterviews,
} from './interviews';

const NEW_INTERVIEW = {
  scheduledAt: '2030-06-01T14:00:00.000Z',
  mode: 'onsite' as const,
};

describe('interviews api', () => {
  beforeEach(() => {
    resetMockData();
    mockFetchProbe();
  });

  it('create and delete refresh only the owning application list', async () => {
    const { result } = renderHook(
      () => ({
        interviews: useInterviews(1),
        create: useCreateInterview(1),
        remove: useDeleteInterview(1),
        probe: useFetchProbe(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () =>
        result.current.interviews.isSuccess && result.current.probe.isSuccess,
    );
    const seeded = result.current.interviews.data?.interviews.length ?? 0;

    result.current.create.mutate(NEW_INTERVIEW);
    await waitForQuerySuccess(() => result.current.create.isSuccess);
    await waitForQuerySuccess(
      () => result.current.interviews.data?.interviews.length === seeded + 1,
    );
    const created = result.current.interviews.data?.interviews.at(-1);
    if (created === undefined) {
      throw new Error('expected the created interview in the refreshed list');
    }
    expect(fetchProbeCount()).toBe(1);

    result.current.remove.mutate(created.id);
    await waitForQuerySuccess(() => result.current.remove.isSuccess);
    await waitForQuerySuccess(
      () => result.current.interviews.data?.interviews.length === seeded,
    );
    expect(fetchProbeCount()).toBe(1);
    expect(mockDb.interviews.some((i) => i.id === created.id)).toBe(false);
  });
});
