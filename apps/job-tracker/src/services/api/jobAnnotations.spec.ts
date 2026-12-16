import { renderHook, waitFor } from '@testing-library/react';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import { expectApiErrorCode } from '../../test/apiError';
import { ApiTestWrapper, waitForQuerySuccess } from '../../test/TestUtils';
import type { JobFilter } from '../types/job';
import { apiClient } from './client';
import {
  useAddJobNote,
  useDeleteJobNote,
  useDiscardJob,
  useJobNotes,
  useRestoreJob,
  useSetJobFavorite,
} from './jobAnnotations';
import { useJob, useJobs } from './jobs';

const favoriteSeed = seedJobs.find((job) => job.isFavorite === true);
const plainSeed = seedJobs.find((job) => job.isFavorite !== true);
if (favoriteSeed === undefined || plainSeed === undefined) {
  throw new Error('expected favorite and non-favorite seed jobs');
}

function renderAnnotationHooks(jobId: number) {
  return renderHook(
    () => ({
      detail: useJob(jobId),
      notes: useJobNotes(jobId),
      favorite: useSetJobFavorite(),
      discard: useDiscardJob(),
      restore: useRestoreJob(),
      addNote: useAddJobNote(jobId),
      deleteNote: useDeleteJobNote(jobId),
    }),
    { wrapper: ApiTestWrapper },
  );
}

function renderListHooks(filter?: JobFilter) {
  return renderHook(
    () => ({
      list: useJobs(filter),
      discard: useDiscardJob(),
      restore: useRestoreJob(),
    }),
    { wrapper: ApiTestWrapper },
  );
}

describe('job annotations', () => {
  it('toggles favorite on and off for a job', async () => {
    const { result } = renderAnnotationHooks(plainSeed.id);
    await waitForQuerySuccess(() => result.current.detail.isSuccess);
    expect(result.current.detail.data?.isFavorite).not.toBe(true);

    result.current.favorite.mutate({ id: plainSeed.id, favorite: true });
    await waitForQuerySuccess(() => result.current.favorite.isSuccess);
    await waitFor(() => {
      expect(result.current.detail.data?.isFavorite).toBe(true);
    });

    result.current.favorite.mutate({ id: plainSeed.id, favorite: false });
    await waitForQuerySuccess(() => result.current.favorite.isSuccess);
    await waitFor(() => {
      expect(result.current.detail.data?.isFavorite).toBe(false);
    });
  });

  it('discards a job out of the default list and restores it back', async () => {
    const { result } = renderListHooks();
    await waitForQuerySuccess(() => result.current.list.isSuccess);
    const containsSeed = () =>
      result.current.list.data?.jobs.some((job) => job.id === plainSeed.id);
    expect(containsSeed()).toBe(true);

    result.current.discard.mutate(plainSeed.id);
    await waitForQuerySuccess(() => result.current.discard.isSuccess);
    await waitFor(() => {
      expect(containsSeed()).toBe(false);
    });

    result.current.restore.mutate(plainSeed.id);
    await waitForQuerySuccess(() => result.current.restore.isSuccess);
    await waitFor(() => {
      expect(containsSeed()).toBe(true);
    });
  });

  it('lists only discarded jobs when discarded=only', async () => {
    const { result } = renderListHooks({ discarded: 'only' });
    await waitForQuerySuccess(() => result.current.list.isSuccess);
    expect(result.current.list.data?.jobs).toHaveLength(0);

    result.current.discard.mutate(plainSeed.id);
    await waitForQuerySuccess(() => result.current.discard.isSuccess);

    await waitFor(() => {
      const jobs = result.current.list.data?.jobs ?? [];
      expect(jobs.map((job) => job.id)).toEqual([plainSeed.id]);
      expect(jobs[0]?.discardedAt).not.toBeNull();
    });
  });

  it('returns only favorited jobs when favorite=true', async () => {
    const { result } = renderListHooks({ favorite: true });
    await waitForQuerySuccess(() => result.current.list.isSuccess);
    const jobs = result.current.list.data?.jobs ?? [];
    expect(jobs.length).toBeGreaterThan(0);
    expect(jobs.every((job) => job.isFavorite === true)).toBe(true);
    expect(jobs.some((job) => job.id === favoriteSeed.id)).toBe(true);
  });
});

describe('job notes', () => {
  it('lists seeded notes for a job', async () => {
    const { result } = renderAnnotationHooks(1);
    await waitForQuerySuccess(() => result.current.notes.isSuccess);
    expect(result.current.notes.data?.notes).toHaveLength(1);
    expect(result.current.notes.data?.notes[0]?.jobId).toBe(1);
  });

  it('adds and deletes a note', async () => {
    const { result } = renderAnnotationHooks(plainSeed.id);
    await waitForQuerySuccess(() => result.current.notes.isSuccess);
    expect(result.current.notes.data?.notes).toHaveLength(0);

    result.current.addNote.mutate({
      body: '  Ask about on-call rotation  ',
    });
    await waitForQuerySuccess(() => result.current.addNote.isSuccess);
    expect(result.current.addNote.data?.body).toBe(
      'Ask about on-call rotation',
    );

    await waitFor(() => {
      expect(result.current.notes.data?.notes).toHaveLength(1);
    });
    const noteId = result.current.notes.data?.notes[0]?.id;
    if (noteId === undefined) throw new Error('expected note id');

    result.current.deleteNote.mutate(noteId);
    await waitForQuerySuccess(() => result.current.deleteNote.isSuccess);

    await waitFor(() => {
      expect(result.current.notes.data?.notes).toHaveLength(0);
    });
  });
});

describe('annotation error paths', () => {
  it('returns not_found for annotation calls on a missing job or note', async () => {
    await expectApiErrorCode(
      apiClient.put('/api/jobs/999999/favorite'),
      'not_found',
    );
    await expectApiErrorCode(
      apiClient.delete('/api/jobs/999999/favorite'),
      'not_found',
    );
    await expectApiErrorCode(
      apiClient.post('/api/jobs/999999/discard'),
      'not_found',
    );
    await expectApiErrorCode(
      apiClient.post('/api/jobs/999999/restore'),
      'not_found',
    );
    await expectApiErrorCode(
      apiClient.get('/api/jobs/999999/notes'),
      'not_found',
    );
    await expectApiErrorCode(
      apiClient.post('/api/jobs/999999/notes', { body: 'note' }),
      'not_found',
    );
    await expectApiErrorCode(
      apiClient.delete('/api/notes/999999'),
      'not_found',
    );
  });

  it('rejects an empty note body', async () => {
    await expectApiErrorCode(
      apiClient.post(`/api/jobs/${plainSeed.id}/notes`, { body: '   ' }),
      'validation_error',
    );
  });
});
