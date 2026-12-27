import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type {
  ApplyArtifact,
  ApplyFillPlan,
  ApplyRun,
  ApplyRunListPage,
  ApplyRunReview,
  ApplyRunStatus,
} from '../types/applyRun';
import {
  getJson,
  patchJson,
  postJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import { paginationParams } from './pagination';
import {
  applyArtifactResponseSchema,
  applyFillPlanResponseSchema,
  applyRunResponseSchema,
  applyRunsResponseSchema,
} from './schemas/applySchemas';

export const APPLY_RUNS_QUERY_KEY = ['apply-runs'];

const APPLY_RUNS_PAGE_SIZE = 50;

export interface ApplyRunsQueryFilter {
  status?: ApplyRunStatus | undefined;
  applicationId?: number | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

export function useApplyRuns(
  filter: ApplyRunsQueryFilter = {},
  options?: Omit<UseQueryOptions<ApplyRunListPage>, 'queryKey' | 'queryFn'>,
) {
  const {
    limit = APPLY_RUNS_PAGE_SIZE,
    offset = 0,
    status,
    applicationId,
  } = filter;
  const params = paginationParams(limit, offset);
  if (status) params.set('status', status);
  if (applicationId) params.set('application_id', String(applicationId));

  return useApiQuery(
    [...APPLY_RUNS_QUERY_KEY, filter],
    () =>
      getJson(`/api/apply-runs?${params.toString()}`, applyRunsResponseSchema),
    options,
  );
}

export function useApplyRun(
  id: number,
  options?: Omit<UseQueryOptions<ApplyRun>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [...APPLY_RUNS_QUERY_KEY, id],
    () => getJson(`/api/apply-runs/${id}`, applyRunResponseSchema),
    options,
  );
}

/** Latest run for an application (queue UI orders by recency). */
export function useLatestApplyRun(
  applicationId: number,
  options?: Omit<UseQueryOptions<ApplyRunListPage>, 'queryKey' | 'queryFn'>,
) {
  return useApplyRuns({ applicationId, limit: 1 }, options);
}

export function useEnqueueApplyRun(
  options?: Omit<UseMutationOptions<ApplyRun, Error, number>, 'mutationFn'>,
) {
  return useApiMutation(
    (applicationId: number) =>
      postJson(
        `/api/applications/${applicationId}/apply`,
        applyRunResponseSchema,
      ),
    [APPLY_RUNS_QUERY_KEY],
    options,
  );
}

export interface ReviewApplyRunVariables {
  id: number;
  review: ApplyRunReview;
}

export function useReviewApplyRun(
  options?: Omit<
    UseMutationOptions<ApplyRun, Error, ReviewApplyRunVariables>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    ({ id, review }: ReviewApplyRunVariables) =>
      patchJson(`/api/apply-runs/${id}`, applyRunResponseSchema, review),
    [APPLY_RUNS_QUERY_KEY],
    options,
  );
}

export interface RedraftApplyRunVariables {
  id: number;
  fieldKey?: string | undefined;
}

/** Re-drafts the run's AI-eligible answers; `fieldKey` narrows to one field. */
export function useRedraftApplyRun(
  options?: Omit<
    UseMutationOptions<ApplyRun, Error, RedraftApplyRunVariables>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    ({ id, fieldKey }: RedraftApplyRunVariables) =>
      postJson(`/api/apply-runs/${id}/redraft`, applyRunResponseSchema, {
        fieldKey,
      }),
    [APPLY_RUNS_QUERY_KEY],
    options,
  );
}

/** Fill payload for the Almost Apply extension or the copy-paste view. */
export function useApplyFillPlan(
  runId: number,
  options?: Omit<UseQueryOptions<ApplyFillPlan>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [...APPLY_RUNS_QUERY_KEY, runId, 'fill-plan'],
    () =>
      getJson(
        `/api/apply-runs/${runId}/fill-plan`,
        applyFillPlanResponseSchema,
      ),
    options,
  );
}

/** Fetches one stored artifact (resume/cover-letter text) for preview. */
export function useApplyArtifact(
  runId: number,
  name: string,
  options?: Omit<UseQueryOptions<ApplyArtifact>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    [...APPLY_RUNS_QUERY_KEY, runId, 'artifacts', name],
    () =>
      getJson(
        `/api/apply-runs/${runId}/artifacts/${encodeURIComponent(name)}`,
        applyArtifactResponseSchema,
      ),
    options,
  );
}
