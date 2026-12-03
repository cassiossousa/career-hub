import { HttpResponse, http } from 'msw';
import type {
  Application,
  ApplicationCreate,
  ApplicationUpdate,
} from '../services/types/application';
import type { Resume } from '../services/types/resume';
import {
  applicationNotFoundJson,
  conflictJson,
  or,
  pageOf,
} from './mockShared';
import { eventsForApp, mockDb, pushAppEvent } from './mockState';

function changed(
  body: ApplicationUpdate,
  before: Application,
  key: keyof ApplicationUpdate & keyof Application,
): boolean {
  return body[key] !== undefined && body[key] !== before[key];
}

function recordApplicationPatchEvents(
  app: Application,
  before: Application,
  body: ApplicationUpdate,
) {
  if (changed(body, before, 'status')) {
    pushAppEvent(app.id, 'status_changed', {
      from: before.status,
      to: app.status,
    });
  }
  if (changed(body, before, 'notes')) {
    pushAppEvent(app.id, 'note_added', {});
  }
  if (changed(body, before, 'followUpAt')) {
    pushAppEvent(
      app.id,
      body.followUpAt === null ? 'follow_up_cleared' : 'follow_up_set',
      body.followUpAt === null ? {} : { at: body.followUpAt },
    );
  }
}

export function findApplication(id: number): Application | Response {
  return (
    mockDb.applications.find((a) => a.id === id) ?? applicationNotFoundJson()
  );
}

export function applicationResume(applicationId: number): Resume | undefined {
  return mockDb.resumes.find((r) => r.applicationId === applicationId);
}

export function resumeLocked(applicationId: number): boolean {
  const application = mockDb.applications.find((a) => a.id === applicationId);
  return application === undefined || application.status !== 'saved';
}

function applicationFromBody(body: ApplicationCreate): Application | Response {
  if (mockDb.applications.some((a) => a.jobId === body.jobId)) {
    return conflictJson('conflict', 'Application already exists');
  }
  const now = new Date().toISOString();
  const app: Application = {
    id: mockDb.nextApplicationId++,
    status: or(body.status, 'saved'),
    notes: or(body.notes, null),
    appliedAt: or(body.appliedAt, null),
    followUpAt: or(body.followUpAt, null),
    tags: or(body.tags, []),
    portfolioId: or(mockDb.portfolio?.id, 1),
    statusChangedAt: now,
    createdAt: now,
    jobId: body.jobId,
  };
  mockDb.applications.push(app);
  eventsForApp(app.id);
  pushAppEvent(app.id, 'created', { status: app.status });
  return app;
}

export const applicationHandlers = [
  http.get('/api/applications', ({ request }) => {
    const params = new URL(request.url).searchParams;
    let result = [...mockDb.applications];
    const status = params.get('status');
    const jobId = params.get('jobId');
    const followUp = params.get('followUp');
    const tag = params.get('tag');
    if (status) result = result.filter((a) => a.status === status);
    if (jobId) result = result.filter((a) => a.jobId === Number(jobId));
    if (tag) result = result.filter((a) => a.tags.includes(tag));
    if (followUp === 'due' || followUp === 'upcoming') {
      const now = Date.now();
      result = result.filter((a) => {
        if (a.followUpAt === null) return false;
        const at = new Date(a.followUpAt).getTime();
        return followUp === 'due' ? at <= now : at > now;
      });
    }
    const { items, total } = pageOf(result, params);
    return HttpResponse.json({ applications: items, total });
  }),

  http.post('/api/applications', async ({ request }) => {
    const body = (await request.json()) as ApplicationCreate;
    const app = applicationFromBody(body);
    if (app instanceof Response) return app;
    return HttpResponse.json(app, { status: 201 });
  }),

  http.get('/api/applications/:id/events', ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const sorted = eventsForApp(app.id).toSorted(
      (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id,
    );
    const { items, total } = pageOf(sorted, new URL(request.url).searchParams);
    return HttpResponse.json({ events: items, total });
  }),

  http.get('/api/applications/:id', ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    return HttpResponse.json(app);
  }),

  http.patch('/api/applications/:id', async ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const before = { ...app };
    const body = (await request.json()) as ApplicationUpdate;
    Object.assign(app, body, { statusChangedAt: new Date().toISOString() });
    recordApplicationPatchEvents(app, before, body);
    return HttpResponse.json(app);
  }),
];
