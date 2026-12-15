import { renderHook, waitFor } from '@testing-library/react';
import { enContent } from '../../mocks/seeds/seedPortfolio';
import {
  ApiTestWrapper,
  fetchProbeCount,
  mockFetchProbe,
  useFetchProbe,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import { usePortfolio, useUpsertPortfolio } from './portfolio';

describe('portfolio api', () => {
  it('upserts a locale document and refreshes only the portfolio query', async () => {
    mockFetchProbe();
    const { result } = renderHook(
      () => ({
        portfolio: usePortfolio(),
        save: useUpsertPortfolio(),
        probe: useFetchProbe(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () =>
        result.current.portfolio.isSuccess && result.current.probe.isSuccess,
    );

    result.current.save.mutate({
      ...enContent,
      locale: 'en',
      summary: 'Spec-updated portfolio summary',
    });
    await waitForQuerySuccess(() => result.current.save.isSuccess);

    await waitFor(() => {
      expect(result.current.portfolio.data?.documents.en?.summary).toBe(
        'Spec-updated portfolio summary',
      );
    });
    expect(fetchProbeCount()).toBe(1);
  });
});
