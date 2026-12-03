import { HttpResponse, http } from 'msw';
import type { JobCreate } from '../services/types/job';
import type { MatchResult } from '../services/types/match';
import type { PortfolioContent } from '../services/types/portfolio';
import type { ResumeDocument } from '../services/types/resume';
import type { TailoringSuggestions } from '../services/types/tailoring';
import { applicationResume, findApplication } from './mockApplications';
import { computeMatch, type SearchableDoc } from './mockMatchCore';
import { documentFromBody } from './mockResumes';
import {
  applicationNotFoundJson,
  jobNotFoundJson,
  notFoundJson,
  resumeLockedJson,
  resumeNotFoundJson,
} from './mockShared';
import { mockDb } from './mockState';
import { toJob } from './seeds/seedShared';

function portfolioBaselineDoc(): {
  doc: PortfolioContent;
  locale: string;
} | null {
  if (mockDb.portfolio === null) return null;
  const locales = Object.keys(mockDb.portfolio.documents).toSorted();
  const locale = locales.includes('en') ? 'en' : (locales[0] ?? 'en');
  const doc = mockDb.portfolio.documents[locale];
  return doc === undefined ? null : { doc, locale };
}

type MatchBaseline = {
  doc: SearchableDoc;
  baseline: MatchResult['baseline'];
};

function resumeBaseline(applicationId: number): MatchBaseline | null {
  const resume = mockDb.resumes.find((r) => r.applicationId === applicationId);
  if (resume === undefined) return null;
  return {
    doc: resume,
    baseline: {
      kind: 'resume',
      locale: resume.locale,
      applicationId,
    },
  };
}

function portfolioMatchBaseline(): MatchBaseline | null {
  const resolved = portfolioBaselineDoc();
  if (resolved === null) return null;
  return {
    doc: resolved.doc,
    baseline: {
      kind: 'portfolio',
      locale: resolved.locale,
      applicationId: null,
    },
  };
}

function resolveMatchBaseline(
  applicationId: number | undefined,
): MatchBaseline | Response {
  if (applicationId !== undefined) {
    if (!mockDb.applications.some((a) => a.id === applicationId)) {
      return applicationNotFoundJson();
    }
    const resume = resumeBaseline(applicationId);
    if (resume !== null) return resume;
  }
  const fallback = portfolioMatchBaseline();
  return fallback ?? notFoundJson('Portfolio not found');
}

function matchJobById(
  jobId: number,
  algorithm: string,
  applicationId: number | undefined,
): MatchResult | Response {
  const job = mockDb.jobs.find((j) => j.id === jobId);
  if (!job) return jobNotFoundJson();

  const resolved = resolveMatchBaseline(applicationId);
  if (resolved instanceof Response) return resolved;

  return computeMatch(job, resolved.doc, algorithm, resolved.baseline);
}

function tailoringSuggestionsFor(
  applicationId: number,
): TailoringSuggestions | Response {
  const application = findApplication(applicationId);
  if (application instanceof Response) return application;
  const result = matchJobById(application.jobId, 'hybrid', applicationId);
  if (result instanceof Response) return result;

  const missingTerms = [...new Set(result.missingTerms)];
  const unmetRequirements = result.requirements.filter((req) => !req.matched);
  const suggestedSkillTerms = [
    ...new Set(
      unmetRequirements.flatMap((req) =>
        req.text
          .toLowerCase()
          .split(/[^a-z0-9+#.]+/)
          .filter((token) => token.length > 2),
      ),
    ),
  ].slice(0, 8);
  const guidance: TailoringSuggestions['guidance'] = [
    'keep_facts_unchanged',
    'review_before_submit',
  ];
  if (result.matchedTerms.length > 0) {
    guidance.unshift('emphasize_matched_terms');
  }
  if (missingTerms.length > 0) {
    guidance.unshift('address_missing_terms', 'tag_bullets_with_skills');
  }
  return { guidance, missingTerms, suggestedSkillTerms, unmetRequirements };
}

export const matchJobHandlers = [
  http.get('/api/jobs/:id/match', ({ params, request }) => {
    const query = new URL(request.url).searchParams;
    const algorithm = query.get('algorithm') ?? 'hybrid';
    const applicationIdParam = query.get('applicationId');
    const applicationId =
      applicationIdParam === null ? undefined : Number(applicationIdParam);
    const result = matchJobById(Number(params.id), algorithm, applicationId);
    if (result instanceof Response) return result;
    return HttpResponse.json(result);
  }),
];

export const matchApplicationHandlers = [
  http.get('/api/applications/:id/match', ({ params, request }) => {
    const applicationId = Number(params.id);
    const application = findApplication(applicationId);
    if (application instanceof Response) return application;
    const algorithm =
      new URL(request.url).searchParams.get('algorithm') ?? 'hybrid';
    const result = matchJobById(application.jobId, algorithm, applicationId);
    if (result instanceof Response) return result;
    return HttpResponse.json(result);
  }),

  http.get('/api/applications/:id/tailoring', ({ params }) => {
    const suggestions = tailoringSuggestionsFor(Number(params.id));
    if (suggestions instanceof Response) return suggestions;
    return HttpResponse.json(suggestions);
  }),

  http.post('/api/applications/:id/resume/tailor', ({ params }) => {
    const applicationId = Number(params.id);
    const application = findApplication(applicationId);
    if (application instanceof Response) return application;
    if (application.status !== 'saved') {
      return resumeLockedJson();
    }
    const resume = applicationResume(applicationId);
    if (!resume) {
      return resumeNotFoundJson();
    }
    const suggestions = tailoringSuggestionsFor(applicationId);
    if (suggestions instanceof Response) return suggestions;
    return HttpResponse.json({
      document: {
        ...documentFromBody(resume),
        schemaVersion: resume.schemaVersion ?? 1,
      },
      suggestions,
      guard: { passed: true, violations: [] },
      meta: {
        source: 'llm_dry_run',
        generatedAt: new Date().toISOString(),
      },
      llmEnabled: true,
    });
  }),
];

export const matchRankHandlers = [
  http.post('/api/match/rank', async ({ request }) => {
    const body = (await request.json()) as {
      algorithm?: string;
      applicationId?: number | null;
      jobIds?: number[];
      locale?: string | null;
    };
    const ids = (body.jobIds ?? [])
      .filter((id): id is number => typeof id === 'number')
      .slice(0, 200);
    const results: { jobId: number; result: MatchResult }[] = [];
    for (const jobId of ids) {
      const result = matchJobById(
        jobId,
        body.algorithm ?? 'hybrid',
        body.applicationId ?? undefined,
      );
      if (!(result instanceof Response)) {
        results.push({ jobId, result });
      }
    }
    results.sort(
      (a, b) => b.result.score - a.result.score || a.jobId - b.jobId,
    );
    return HttpResponse.json({ results });
  }),

  http.post('/api/match', async ({ request }) => {
    const body = (await request.json()) as {
      algorithm?: string;
      job: JobCreate;
      resume: ResumeDocument;
    };
    const job = toJob(body.job, 0);
    const result = computeMatch(
      job,
      documentFromBody(body.resume),
      body.algorithm ?? 'hybrid',
      { kind: 'resume', locale: body.resume.locale, applicationId: null },
    );
    return HttpResponse.json(result);
  }),
];
