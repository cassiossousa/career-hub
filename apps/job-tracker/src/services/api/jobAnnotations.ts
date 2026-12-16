import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type { Job, JobNote, JobNoteCreate, JobNoteList } from '../types/job';
import {
  deleteJson,
  getJson,
  postJson,
  putJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import { apiClient } from './client';
import { JOBS_QUERY_KEY } from './jobs';
import {
  jobNoteResponseSchema,
  jobNotesResponseSchema,
  jobResponseSchema,
} from './schemas/jobSchemas';

const jobNotesKey = (jobId: number) => ['jobNotes', jobId] as const;

function deleteFavorite(jobId: number): Promise<Job> {
  return apiClient
    .delete(`/api/jobs/${jobId}/favorite`)
    .then((response) => jobResponseSchema.parse(response.data));
}

export interface SetJobFavoriteVariables {
  id: number;
  favorite: boolean;
}

/** PUT/DELETE /api/jobs/{id}/favorite - the verb depends on the target state. */
export function useSetJobFavorite(
  options?: Omit<
    UseMutationOptions<Job, Error, SetJobFavoriteVariables>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    ({ id, favorite }: SetJobFavoriteVariables) =>
      favorite
        ? putJson(`/api/jobs/${id}/favorite`, jobResponseSchema)
        : deleteFavorite(id),
    [JOBS_QUERY_KEY],
    options,
  );
}

export function useDiscardJob(
  options?: Omit<UseMutationOptions<Job, Error, number>, 'mutationFn'>,
) {
  return useApiMutation(
    (id: number) => postJson(`/api/jobs/${id}/discard`, jobResponseSchema),
    [JOBS_QUERY_KEY],
    options,
  );
}

export function useRestoreJob(
  options?: Omit<UseMutationOptions<Job, Error, number>, 'mutationFn'>,
) {
  return useApiMutation(
    (id: number) => postJson(`/api/jobs/${id}/restore`, jobResponseSchema),
    [JOBS_QUERY_KEY],
    options,
  );
}

export function useJobNotes(
  jobId: number,
  options?: Omit<UseQueryOptions<JobNoteList>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    jobNotesKey(jobId),
    () => getJson(`/api/jobs/${jobId}/notes`, jobNotesResponseSchema),
    { enabled: jobId > 0, ...options },
  );
}

export function useAddJobNote(
  jobId: number,
  options?: Omit<
    UseMutationOptions<JobNote, Error, JobNoteCreate>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    (body: JobNoteCreate) =>
      postJson(`/api/jobs/${jobId}/notes`, jobNoteResponseSchema, body),
    [jobNotesKey(jobId)],
    options,
  );
}

export function useDeleteJobNote(
  jobId: number,
  options?: Omit<UseMutationOptions<void, Error, number>, 'mutationFn'>,
) {
  return useApiMutation(
    (noteId: number) => deleteJson(`/api/notes/${noteId}`),
    [jobNotesKey(jobId)],
    options,
  );
}
