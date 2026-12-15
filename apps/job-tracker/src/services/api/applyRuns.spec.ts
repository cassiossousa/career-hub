import { renderHook } from '@testing-library/react';
import { seedApplyRuns } from '../../mocks/seeds/seedApplyRuns';
import { expectApiErrorCode } from '../../test/apiError';
import {
  ApiTestWrapper,
  expectQueryError,
  mockApiCaptureJson,
  mockApiJson,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import type { ApplyRun } from '../types/applyRun';
import {
  useApplyArtifact,
  useApplyFillPlan,
  useApplyRun,
  useApplyRuns,
  useEnqueueApplyRun,
  useLatestApplyRun,
  useReviewApplyRun,
} from './applyRuns';
import { apiClient } from './client';

function expectPhoneProposed(run: ApplyRun | undefined): void {
  expect(run?.proposedAnswers.phone?.value).toBe('+55 11 98888-7777');
  expect(run?.proposedAnswers.phone?.source).toBe('manual');
}

describe('apply runs api', () => {
  it('lists the seeded runs', async () => {
    const { result } = renderHook(() => useApplyRuns(), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.total).toBe(seedApplyRuns.length);
    expect(result.current.data?.runs[0]?.status).toBeDefined();
  });

  it('filters runs by status', async () => {
    const { result } = renderHook(
      () => useApplyRuns({ status: 'ready_for_review' }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(
      result.current.data?.runs.every((r) => r.status === 'ready_for_review'),
    ).toBe(true);
    expect(result.current.data?.total).toBe(1);
  });

  it('fetches a single run with form fields', async () => {
    const { result } = renderHook(() => useApplyRun(1), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.formFields.length).toBeGreaterThan(0);
    expect(result.current.data?.proposedAnswers.email?.value).toBe(
      'cassio@example.com',
    );
  });

  it('enqueues a run for a saved application', async () => {
    const { result } = renderHook(
      () => ({
        enqueue: useEnqueueApplyRun(),
        runs: useApplyRuns(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.runs.isSuccess);
    const before = result.current.runs.data?.total ?? 0;

    result.current.enqueue.mutate(10);
    await waitForQuerySuccess(() => result.current.enqueue.isSuccess);

    expect(result.current.enqueue.data?.status).toBe('queued');
    await waitForQuerySuccess(() => {
      const page = result.current.runs.data;
      return page !== undefined && page.total === before + 1;
    });
  });

  it('rejects enqueue for a non-saved application', async () => {
    const { result } = renderHook(() => useEnqueueApplyRun(), {
      wrapper: ApiTestWrapper,
    });
    result.current.mutate(1); // application 1 is 'applied'
    await waitForQuerySuccess(() => result.current.isError);
    await expectApiErrorCode(
      apiClient.post('/api/applications/1/apply'),
      'apply_conflict',
    );
  });

  it('reviews a run: edit then approve', async () => {
    const { result } = renderHook(
      () => ({
        run: useApplyRun(1),
        review: useReviewApplyRun(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.run.isSuccess);

    result.current.review.mutate({
      id: 1,
      review: { action: 'edit', answers: { phone: '+55 11 98888-7777' } },
    });
    await waitForQuerySuccess(() => result.current.review.isSuccess);
    expectPhoneProposed(result.current.review.data);

    result.current.review.mutate({ id: 1, review: { action: 'approve' } });
    await waitForQuerySuccess(() => result.current.review.isSuccess);
    expect(result.current.review.data?.status).toBe('approved');

    result.current.review.mutate({
      id: 1,
      review: { action: 'mark_submitted' },
    });
    await waitForQuerySuccess(() => result.current.review.isSuccess);
    expect(result.current.review.data?.status).toBe('submitted');
    expect(result.current.review.data?.submittedAt).not.toBeNull();
  });
});

describe('apply runs api query and artifact hooks', () => {
  it('fetches an artifact preview', async () => {
    const { result } = renderHook(() => useApplyArtifact(1, 'resume.txt'), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.contentType).toBe('text/plain');
    expect(result.current.data?.text).toContain('Cassio');
  });

  it('sends status and application_id filter params', async () => {
    const capture = mockApiCaptureJson('get', '/api/apply-runs', {
      runs: [],
      total: 0,
    });
    const { result } = renderHook(
      () => useApplyRuns({ status: 'queued', applicationId: 7 }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);

    const search = new URL(capture.requestUrl()).searchParams;
    expect(search.get('status')).toBe('queued');
    expect(search.get('application_id')).toBe('7');
  });

  it('requests a single latest run for an application', async () => {
    const capture = mockApiCaptureJson('get', '/api/apply-runs', {
      runs: [],
      total: 0,
    });
    const { result } = renderHook(() => useLatestApplyRun(7), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);

    const query = new URL(capture.requestUrl()).searchParams;
    expect(query.get('application_id')).toBe('7');
    expect(query.get('limit')).toBe('1');
  });

  it('caches fill plans per run id', async () => {
    const { result } = renderHook(
      () => ({ first: useApplyFillPlan(1), second: useApplyFillPlan(2) }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () => result.current.first.isSuccess && result.current.second.isSuccess,
    );
    expect(result.current.first.data?.run.id).toBe(1);
    expect(result.current.second.data?.run.id).toBe(2);
  });

  it('caches artifacts per run and name', async () => {
    const { result } = renderHook(
      () => ({
        resume: useApplyArtifact(1, 'resume.txt'),
        letter: useApplyArtifact(1, 'cover_letter.txt'),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(
      () => result.current.resume.isSuccess && result.current.letter.isSuccess,
    );
    expect(result.current.resume.data?.text).not.toBe(
      result.current.letter.data?.text,
    );
  });

  it('surfaces a 404 for a missing run', async () => {
    await expectApiErrorCode(
      apiClient.get('/api/apply-runs/9999'),
      'not_found',
    );
  });

  it('surfaces list errors', async () => {
    mockApiJson(
      'get',
      '/api/apply-runs',
      { error: { code: 'UPSTREAM', message: 'Runs unavailable' } },
      500,
    );
    const { result } = renderHook(() => useApplyRuns(), {
      wrapper: ApiTestWrapper,
    });
    await expectQueryError(result);
  });
});
