import { HttpResponse, http } from 'msw';
import type { ApplyRun, ApplyRunReview } from '../services/types/applyRun';
import { findApplication } from './mockApplications';
import { applyRunReview, redraftApplyRun } from './mockApplyActions';
import {
  ACTIVE_APPLY_STATUSES,
  detectApplyProvider,
  drainApplyRuns,
  findApplyRun,
} from './mockApplyDrain';
import { mockApplyUrl, mockFillSlots } from './mockApplySolides';
import { conflictJson, notFoundJson, pageOf } from './mockShared';
import { mockDb, pushAppEvent } from './mockState';

export const applyHandlers = [
  http.post('/api/applications/:id/apply', ({ params }) => {
    const application = findApplication(Number(params.id));
    if (application instanceof Response) return application;
    if (application.status !== 'saved') {
      return conflictJson(
        'apply_conflict',
        'Only saved applications can be queued for auto-apply',
      );
    }
    drainApplyRuns();
    if (
      mockDb.applyRuns.some(
        (r) =>
          r.applicationId === application.id &&
          ACTIVE_APPLY_STATUSES.has(r.status),
      )
    ) {
      return conflictJson(
        'apply_conflict',
        'An active apply run already exists',
      );
    }
    const now = new Date().toISOString();
    const job = mockDb.jobs.find((j) => j.id === application.jobId);
    const run: ApplyRun = {
      id: mockDb.nextApplyRunId++,
      applicationId: application.id,
      jobId: application.jobId,
      status: 'queued',
      provider: job === undefined ? 'unknown' : detectApplyProvider(job.url),
      attempt: 0,
      formFields: [],
      proposedAnswers: {},
      artifacts: {},
      result: null,
      error: null,
      submittedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    mockDb.applyRuns.push(run);
    pushAppEvent(application.id, 'apply_enqueued', { run_id: run.id });
    return HttpResponse.json(run, { status: 201 });
  }),

  http.get('/api/apply-runs', ({ request }) => {
    drainApplyRuns();
    const params = new URL(request.url).searchParams;
    let result = [...mockDb.applyRuns].toSorted((a, b) => b.id - a.id);
    const status = params.get('status');
    const applicationId = params.get('application_id');
    if (status) result = result.filter((r) => r.status === status);
    if (applicationId) {
      result = result.filter((r) => r.applicationId === Number(applicationId));
    }
    const { items, total } = pageOf(result, params);
    return HttpResponse.json({ runs: items, total });
  }),

  http.get('/api/apply-runs/:id', ({ params }) => {
    const run = findApplyRun(Number(params.id));
    if (run instanceof Response) return run;
    return HttpResponse.json(run);
  }),

  http.get('/api/apply-runs/:id/fill-plan', ({ params }) => {
    const run = findApplyRun(Number(params.id));
    if (run instanceof Response) return run;
    return HttpResponse.json({
      run,
      applyUrl: mockApplyUrl(run),
      slots: mockFillSlots(run),
    });
  }),

  http.patch('/api/apply-runs/:id', async ({ params, request }) => {
    const run = findApplyRun(Number(params.id));
    if (run instanceof Response) return run;
    const body = (await request.json()) as ApplyRunReview;
    const outcome = applyRunReview(run, body);
    if (outcome instanceof Response) return outcome;
    return HttpResponse.json(outcome);
  }),

  http.post('/api/apply-runs/:id/redraft', async ({ params, request }) => {
    const run = findApplyRun(Number(params.id));
    if (run instanceof Response) return run;
    const body = (await request.json()) as { fieldKey?: string | undefined };
    const outcome = redraftApplyRun(
      run,
      new Date().toISOString(),
      body.fieldKey,
    );
    if (outcome instanceof Response) return outcome;
    mockDb.applyRuns = mockDb.applyRuns.map((r) =>
      r.id === run.id ? outcome : r,
    );
    return HttpResponse.json(outcome);
  }),

  http.get('/api/apply-runs/:id/artifacts/:name', ({ params }) => {
    const run = findApplyRun(Number(params.id));
    if (run instanceof Response) return run;
    const name = String(params.name);
    if (!(name in run.artifacts)) {
      return notFoundJson('Artifact not found');
    }
    const artifact = mockDb.applyArtifactTexts.get(`${run.id}:${name}`);
    if (artifact === undefined) {
      return notFoundJson('Artifact not found');
    }
    return HttpResponse.json(artifact);
  }),
];
