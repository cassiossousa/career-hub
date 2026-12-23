import { HttpResponse, http } from 'msw/http';
import type {
  Interview,
  InterviewCreate,
  InterviewUpdate,
} from '../services/types/interview';
import { findApplication } from './mockApplications';
import { notFoundJson, or, pageOf } from './mockShared';
import { mockDb } from './mockState';

export const interviewHandlers = [
  http.get('/api/applications/:id/interviews', ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const result = mockDb.interviews
      .filter((i) => i.applicationId === app.id)
      .toSorted((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    const { items, total } = pageOf(result, new URL(request.url).searchParams);
    return HttpResponse.json({ interviews: items, total });
  }),

  http.post('/api/applications/:id/interviews', async ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const body = (await request.json()) as InterviewCreate;
    const now = new Date().toISOString();
    const interview: Interview = {
      id: mockDb.nextInterviewId++,
      applicationId: app.id,
      mode: or(body.mode, 'video'),
      outcome: or(body.outcome, 'pending'),
      scheduledAt: body.scheduledAt,
      durationMinutes: or(body.durationMinutes, null),
      roundLabel: or(body.roundLabel, null),
      location: or(body.location, null),
      notes: or(body.notes, null),
      createdAt: now,
      updatedAt: now,
    };
    mockDb.interviews.push(interview);
    return HttpResponse.json(interview, { status: 201 });
  }),

  http.patch('/api/interviews/:id', async ({ params, request }) => {
    const interview = mockDb.interviews.find((i) => i.id === Number(params.id));
    if (!interview) {
      return notFoundJson('Interview not found');
    }
    const body = (await request.json()) as InterviewUpdate;
    Object.assign(interview, body, { updatedAt: new Date().toISOString() });
    return HttpResponse.json(interview);
  }),

  http.delete('/api/interviews/:id', ({ params }) => {
    const index = mockDb.interviews.findIndex(
      (i) => i.id === Number(params.id),
    );
    if (index === -1) {
      return notFoundJson('Interview not found');
    }
    mockDb.interviews.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
