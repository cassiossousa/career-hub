import { renderHook } from '@testing-library/react';
import { expectApiErrorCode } from '../../test/apiError';
import { ApiTestWrapper, waitForQuerySuccess } from '../../test/TestUtils';
import { apiClient, isApiError } from './client';
import { useTailoringSuggestions, useTailorResume } from './resumeTailoring';
import { resumeResponseSchema } from './schemas/resumeSchemas';

describe('resume tailoring api', () => {
  it('returns deterministic suggestions for an application', async () => {
    const { result } = renderHook(() => useTailoringSuggestions(1), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const data = result.current.data;
    expect(data?.guidance.length).toBeGreaterThan(0);
    expect(data?.missingTerms).toBeInstanceOf(Array);
    expect(data?.unmetRequirements).toBeInstanceOf(Array);
    expect(data?.suggestedSkillTerms).toBeInstanceOf(Array);
  });

  it('surfaces not_found for an unknown application', async () => {
    const { result } = renderHook(() => useTailoringSuggestions(99999), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isError);
    const error: unknown = result.current.error;
    if (!isApiError(error)) {
      throw new Error('expected ApiError');
    }
    expect(error.code).toBe('not_found');
  });

  it('rejects tailoring when the application is not saved', async () => {
    const { result } = renderHook(() => useTailorResume(1), {
      wrapper: ApiTestWrapper,
    });
    await expectApiErrorCode(result.current.mutateAsync(), 'resume_locked');
  });

  it('rejects tailoring when the saved application has no resume', async () => {
    const { result } = renderHook(() => useTailorResume(3), {
      wrapper: ApiTestWrapper,
    });
    await expectApiErrorCode(result.current.mutateAsync(), 'not_found');
  });

  it('returns a dry-run draft without mutating the stored resume', async () => {
    const before = await apiClient.get('/api/applications/10/resume');
    const storedSummary = resumeResponseSchema.parse(before.data).summary;

    const { result } = renderHook(() => useTailorResume(10), {
      wrapper: ApiTestWrapper,
    });
    result.current.mutate();
    await waitForQuerySuccess(() => result.current.isSuccess);
    const draft = result.current.data;
    expect(draft?.llmEnabled).toBe(true);
    expect(draft?.guard.passed).toBe(true);
    expect(draft?.document.locale).toBe('pt-BR');
    expect(draft?.document.schemaVersion).toBe(1);
    expect(draft?.suggestions.guidance.length).toBeGreaterThan(0);

    const after = await apiClient.get('/api/applications/10/resume');
    expect(resumeResponseSchema.parse(after.data).summary).toBe(storedSummary);
  });
});
