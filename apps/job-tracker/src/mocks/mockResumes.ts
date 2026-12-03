import { HttpResponse, http } from 'msw';
import type { Resume, ResumeDocument } from '../services/types/resume';
import {
  applicationResume,
  findApplication,
  resumeLocked,
} from './mockApplications';
import {
  conflictJson,
  orEmpty,
  pageOf,
  resumeLockedJson,
  resumeNotFoundJson,
} from './mockShared';
import { mockDb } from './mockState';

export function documentFromBody(body: ResumeDocument): ResumeDocument {
  return {
    locale: body.locale,
    summary: body.summary,
    basics: body.basics,
    experience: orEmpty(body.experience),
    education: orEmpty(body.education),
    certifications: orEmpty(body.certifications),
    languages: orEmpty(body.languages),
    projects: orEmpty(body.projects),
    skillGroups: orEmpty(body.skillGroups),
    schemaVersion: body.schemaVersion,
  };
}

function findResumeById(id: unknown): Resume | undefined {
  return mockDb.resumes.find((r) => r.id === Number(id));
}

function resumeFields(existing: Resume | undefined, now: string) {
  if (existing === undefined) {
    return {
      id: mockDb.nextResumeId++,
      submittedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  }
  return {
    id: existing.id,
    submittedAt: existing.submittedAt,
    createdAt: existing.createdAt,
    updatedAt: now,
  };
}

function upsertApplicationResume(
  applicationId: number,
  body: ResumeDocument,
): Resume | Response {
  if (resumeLocked(applicationId)) return resumeLockedJson();
  const existing = applicationResume(applicationId);
  const now = new Date().toISOString();
  const resume: Resume = {
    applicationId,
    ...documentFromBody(body),
    ...resumeFields(existing, now),
  };
  if (existing) {
    mockDb.resumes = mockDb.resumes.map((r) =>
      r.id === resume.id ? resume : r,
    );
  } else {
    mockDb.resumes.push(resume);
  }
  return resume;
}

export const applicationResumeHandlers = [
  http.get('/api/applications/:id/resume', ({ params }) => {
    const resume = applicationResume(Number(params.id));
    if (!resume) {
      return resumeNotFoundJson();
    }
    return HttpResponse.json(resume);
  }),

  http.put('/api/applications/:id/resume', async ({ params, request }) => {
    const application = findApplication(Number(params.id));
    if (application instanceof Response) return application;
    const body = (await request.json()) as ResumeDocument;
    const resume = upsertApplicationResume(application.id, body);
    if (resume instanceof Response) return resume;
    return HttpResponse.json(resume);
  }),
];

export const resumeHandlers = [
  http.get('/api/resumes', ({ request }) => {
    const { items, total } = pageOf(
      mockDb.resumes.toSorted((a, b) => b.id - a.id),
      new URL(request.url).searchParams,
    );
    return HttpResponse.json({ resumes: items, total });
  }),

  http.post('/api/resumes', async ({ request }) => {
    const body = (await request.json()) as ResumeDocument & {
      applicationId: number;
    };
    if (applicationResume(body.applicationId)) {
      return conflictJson('conflict', 'Resume already exists');
    }
    const now = new Date().toISOString();
    const resume: Resume = {
      id: mockDb.nextResumeId++,
      applicationId: body.applicationId,
      ...documentFromBody(body),
      submittedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    mockDb.resumes.push(resume);
    return HttpResponse.json(resume, { status: 201 });
  }),

  http.get('/api/resumes/:id', ({ params }) => {
    const resume = findResumeById(params.id);
    if (!resume) {
      return resumeNotFoundJson();
    }
    return HttpResponse.json(resume);
  }),

  http.put('/api/resumes/:id', async ({ params, request }) => {
    const resume = findResumeById(params.id);
    if (!resume) {
      return resumeNotFoundJson();
    }
    if (resumeLocked(resume.applicationId)) {
      return resumeLockedJson();
    }
    const body = (await request.json()) as ResumeDocument;
    const updated: Resume = {
      ...resume,
      ...documentFromBody(body),
      updatedAt: new Date().toISOString(),
    };
    mockDb.resumes = mockDb.resumes.map((r) =>
      r.id === updated.id ? updated : r,
    );
    return HttpResponse.json(updated);
  }),
];
