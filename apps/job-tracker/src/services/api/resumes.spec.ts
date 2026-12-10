// @regression-guard: resume hooks fetch the per-application resume (404 -> null) under a scoped query key, and the upsert invalidates exactly that key.
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { mockDb, resetMockData } from '../../mocks/mockState';
import { seedResumeDraft } from '../../mocks/seeds/seedResume';
import {
  createTestQueryClient,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import type { ResumeDocument } from '../types/resume';
import { useApplicationResume, useUpsertApplicationResume } from './resumes';

const APP_WITH_RESUME = 1;
const APP_WITHOUT_RESUME = 999;
const APP_EDITABLE = 10;

let activeClient: QueryClient;

function SpecWrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, { client: activeClient }, children);
}

function useSpecClient() {
  activeClient = createTestQueryClient();
  return activeClient;
}

describe('useApplicationResume', () => {
  beforeEach(() => {
    resetMockData();
  });

  it('returns the seeded resume for the application', async () => {
    const client = useSpecClient();
    const { result } = renderHook(() => useApplicationResume(APP_WITH_RESUME), {
      wrapper: SpecWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.id).toBe(1);
    expect(result.current.data?.applicationId).toBe(APP_WITH_RESUME);
    expect(
      client
        .getQueryCache()
        .find({ queryKey: ['resumes', 'application', APP_WITH_RESUME] }),
    ).toBeDefined();
  }, 20000);

  it('resolves to null when the application has no resume', async () => {
    useSpecClient();
    const { result } = renderHook(
      () => useApplicationResume(APP_WITHOUT_RESUME),
      { wrapper: SpecWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data).toBeNull();
  }, 20000);
});

describe('useUpsertApplicationResume', () => {
  beforeEach(() => {
    resetMockData();
  });

  it('upserts the document and invalidates only the scoped resume key', async () => {
    const client = useSpecClient();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const document: ResumeDocument = seedResumeDraft;
    const { result } = renderHook(
      () => useUpsertApplicationResume(APP_EDITABLE),
      { wrapper: SpecWrapper },
    );

    result.current.mutate(document);
    await waitForQuerySuccess(() => result.current.isSuccess);

    expect(result.current.data?.applicationId).toBe(APP_EDITABLE);
    expect(mockDb.resumes.some((r) => r.applicationId === APP_EDITABLE)).toBe(
      true,
    );
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['resumes', 'application', APP_EDITABLE],
    });
  }, 20000);
});
