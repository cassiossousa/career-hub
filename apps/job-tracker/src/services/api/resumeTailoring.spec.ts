import { renderHook } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';
import { server } from '../../mocks/server';
import { ApiTestWrapper, waitForQuerySuccess } from '../../test/TestUtils';
import { useTailoringSuggestions, useTailorResume } from './resumeTailoring';

describe('resumeTailoring api', () => {
  it('requests suggestions once per application id', async () => {
    const requestedPaths: string[] = [];
    server.use(
      http.get('/api/applications/:id/tailoring', ({ request }) => {
        requestedPaths.push(new URL(request.url).pathname);
        return HttpResponse.json({
          guidance: ['keep_facts_unchanged'],
          missingTerms: [],
          suggestedSkillTerms: [],
          unmetRequirements: [],
        });
      }),
    );

    const { result } = renderHook(
      () => ({
        first: useTailoringSuggestions(1),
        second: useTailoringSuggestions(2),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () => result.current.first.isSuccess && result.current.second.isSuccess,
    );

    expect(requestedPaths.toSorted()).toEqual([
      '/api/applications/1/tailoring',
      '/api/applications/2/tailoring',
    ]);
    expect(result.current.first.data?.guidance).toContain(
      'keep_facts_unchanged',
    );
  });

  it('runs the opt-in tailor dry run for a saved application', async () => {
    const { result } = renderHook(() => useTailorResume(10), {
      wrapper: ApiTestWrapper,
    });
    result.current.mutate();
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.document).toBeDefined();
    expect(result.current.data?.guard).toBeDefined();
  });
});
