import { HttpResponse, http } from 'msw/http';
import type { JobNoteCreate } from '../services/types/job';
import { findJobById, withApplication } from './mockJobs';
import {
  jobNotFoundJson,
  notFoundJson,
  validationErrorJson,
} from './mockShared';
import { mockDb } from './mockState';

function findNoteById(id: unknown) {
  return mockDb.jobNotes.find((note) => note.id === Number(id));
}

function jobOrNotFound(id: unknown) {
  const job = findJobById(id);
  return job === undefined ? jobNotFoundJson() : job;
}

export const jobAnnotationHandlers = [
  http.put('/api/jobs/:id/favorite', ({ params }) => {
    const job = findJobById(params.id);
    if (!job) return jobNotFoundJson();
    job.isFavorite = true;
    return HttpResponse.json(withApplication(job));
  }),

  http.delete('/api/jobs/:id/favorite', ({ params }) => {
    const job = findJobById(params.id);
    if (!job) return jobNotFoundJson();
    job.isFavorite = false;
    return HttpResponse.json(withApplication(job));
  }),

  http.post('/api/jobs/:id/discard', ({ params }) => {
    const resolved = jobOrNotFound(params.id);
    if (resolved instanceof Response) return resolved;
    resolved.discardedAt = new Date().toISOString();
    return HttpResponse.json(withApplication(resolved));
  }),

  http.post('/api/jobs/:id/restore', ({ params }) => {
    const resolved = jobOrNotFound(params.id);
    if (resolved instanceof Response) return resolved;
    resolved.discardedAt = null;
    return HttpResponse.json(withApplication(resolved));
  }),

  http.get('/api/jobs/:id/notes', ({ params }) => {
    const resolved = jobOrNotFound(params.id);
    if (resolved instanceof Response) return resolved;
    const notes = mockDb.jobNotes.filter((note) => note.jobId === resolved.id);
    return HttpResponse.json({ notes });
  }),

  http.post('/api/jobs/:id/notes', async ({ params, request }) => {
    const resolved = jobOrNotFound(params.id);
    if (resolved instanceof Response) return resolved;
    const body = (await request.json()) as JobNoteCreate;
    const text = body.body.trim();
    if (text === '') {
      return validationErrorJson('Note body must not be empty');
    }
    const note = {
      id: mockDb.nextJobNoteId++,
      jobId: resolved.id,
      body: text,
      createdAt: new Date().toISOString(),
    };
    mockDb.jobNotes.push(note);
    return HttpResponse.json(note, { status: 201 });
  }),

  http.delete('/api/notes/:id', ({ params }) => {
    const note = findNoteById(params.id);
    if (!note) return notFoundJson('Note not found');
    mockDb.jobNotes = mockDb.jobNotes.filter((n) => n.id !== note.id);
    return new HttpResponse(null, { status: 204 });
  }),
];
