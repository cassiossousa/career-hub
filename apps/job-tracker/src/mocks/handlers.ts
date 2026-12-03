import { HttpResponse, http } from 'msw';
import {
  isValidSkillGroupName,
  normalizeSkillGroupName,
  skillNameKey,
} from '../services/skills';
import type {
  Application,
  ApplicationCreate,
  ApplicationEvent,
  ApplicationUpdate,
} from '../services/types/application';
import type {
  ApplyRun,
  ApplyRunReview,
  ProposedAnswer,
} from '../services/types/applyRun';
import type {
  ApplicationContact,
  Contact,
  ContactCreate,
} from '../services/types/contact';
import type {
  CoverLetter,
  CoverLetterUpsert,
} from '../services/types/coverLetter';
import type { ProfileFact, ProfileFactUpsert } from '../services/types/facts';
import type {
  IngestionRun,
  IngestionRunTrigger,
} from '../services/types/ingestion';
import type {
  Interview,
  InterviewCreate,
  InterviewUpdate,
} from '../services/types/interview';
import type {
  Job,
  JobCreate,
  JobFilter,
  JobPatch,
} from '../services/types/job';
import type { MatchResult } from '../services/types/match';
import type { Offer, OfferCreate, OfferUpdate } from '../services/types/offer';
import type {
  ExperienceBullet,
  ExperienceEntry,
  Portfolio,
  PortfolioContent,
  PortfolioDocumentWrite,
} from '../services/types/portfolio';
import type { Resume, ResumeDocument } from '../services/types/resume';
import type {
  Skill,
  SkillCreate,
  SkillGroupCreate,
  SkillGroupDefinition,
  SkillGroupLabels,
  SkillGroupRename,
  SkillPatch,
} from '../services/types/skills';
import type { TailoringSuggestions } from '../services/types/tailoring';
import {
  eventsForApplication,
  genericApplyTemplate,
  seedApplicationContacts,
  seedApplications,
  seedApplyArtifacts,
  seedApplyRuns,
  seedContacts,
  seedCoverLetters,
  seedIngestionRuns,
  seedInterviews,
  seedJobs,
  seedOffers,
  seedPortfolio,
  seedProfileFacts,
  seedResume,
  seedResumeDraft,
  seedSkillGroupLabels,
  seedSkillGroups,
  seedSkills,
  toJob,
} from './data';

let jobs = [...seedJobs];
let applications = [...seedApplications];
let portfolio: Portfolio | null = { ...seedPortfolio };
let resumes: Resume[] = [seedResume, seedResumeDraft];
let skills: Skill[] = [...seedSkills];
let ingestionRuns: IngestionRun[] = [...seedIngestionRuns];
let nextIngestionRunId = 100;
let skillGroupLabels: SkillGroupLabels[] = seedSkillGroupLabels.map(
  (entry) => ({
    ...entry,
    labels: { ...entry.labels },
  }),
);
let skillGroups: SkillGroupDefinition[] = seedSkillGroups.map((group) => ({
  ...group,
}));
let nextJobId = 100;
let nextApplicationId = 100;
let nextResumeId = 100;
let nextSkillId = 100;
let interviews: Interview[] = [...seedInterviews];
let contacts: Contact[] = [...seedContacts];
let applicationContacts = [...seedApplicationContacts];
let offers: Offer[] = [...seedOffers];
let coverLetters: CoverLetter[] = [...seedCoverLetters];
let profileFacts: ProfileFact[] = [...seedProfileFacts];
let applyRuns: ApplyRun[] = [...seedApplyRuns];
let redraftSeq = 0;
const applyArtifactTexts = new Map<
  string,
  { contentType: string; text: string }
>(Object.entries(seedApplyArtifacts));
let nextApplyRunId = 100;
const applicationEvents = new Map<number, ApplicationEvent[]>();
let nextInterviewId = 100;
let nextContactId = 100;
let nextOfferId = 100;
let nextCoverLetterId = 100;
let nextEventId = 1000;

function eventsForApp(applicationId: number): ApplicationEvent[] {
  const cached = applicationEvents.get(applicationId);
  if (cached !== undefined) return cached;
  const app = applications.find((a) => a.id === applicationId);
  const events =
    app === undefined ? [] : eventsForApplication(app, applicationId * 100);
  applicationEvents.set(applicationId, events);
  return events;
}

function pushAppEvent(
  applicationId: number,
  kind: ApplicationEvent['kind'],
  payload: Record<string, unknown>,
) {
  const events = eventsForApp(applicationId);
  events.push({
    id: nextEventId++,
    kind,
    payload,
    createdAt: new Date().toISOString(),
  });
}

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

// Handlers mutate entities in place (Object.assign, field writes), so a
// shallow array copy would leak mutations into the shared seed objects and
// across tests. Seeds are JSON-safe - ISO strings, no Dates or Maps.
const freshSeed = <T>(seed: T): T => JSON.parse(JSON.stringify(seed)) as T;

export function resetMockData() {
  jobs = freshSeed(seedJobs);
  applications = freshSeed(seedApplications);
  portfolio = freshSeed(seedPortfolio);
  resumes = freshSeed([seedResume, seedResumeDraft]);
  skills = freshSeed(seedSkills);
  ingestionRuns = freshSeed(seedIngestionRuns);
  interviews = freshSeed(seedInterviews);
  contacts = freshSeed(seedContacts);
  applicationContacts = freshSeed(seedApplicationContacts);
  offers = freshSeed(seedOffers);
  coverLetters = freshSeed(seedCoverLetters);
  profileFacts = freshSeed(seedProfileFacts);
  applyRuns = freshSeed(seedApplyRuns);
  redraftSeq = 0;
  applyArtifactTexts.clear();
  for (const [key, value] of Object.entries(seedApplyArtifacts)) {
    applyArtifactTexts.set(key, value);
  }
  nextApplyRunId = 100;
  applicationEvents.clear();
  nextIngestionRunId = 100;
  skillGroupLabels = seedSkillGroupLabels.map((entry) => ({
    ...entry,
    labels: { ...entry.labels },
  }));
  skillGroups = seedSkillGroups.map((group) => ({ ...group }));
  nextJobId = 100;
  nextApplicationId = 100;
  nextResumeId = 100;
  nextSkillId = 100;
  nextInterviewId = 100;
  nextContactId = 100;
  nextOfferId = 100;
  nextCoverLetterId = 100;
  nextEventId = 1000;
}

function ageInDays(postedAt: string | null): number {
  if (!postedAt) return Number.POSITIVE_INFINITY;
  return (Date.now() - new Date(postedAt).getTime()) / 86400000;
}

const notFoundJson = (message: string) =>
  HttpResponse.json({ error: { code: 'not_found', message } }, { status: 404 });

const or = <T>(value: T | null | undefined, fallback: T): T =>
  value ?? fallback;

const notFoundFor = (message: string) => () => notFoundJson(message);
const conflictFor = (code: string, message: string) => () =>
  conflictJson(code, message);

const jobNotFoundJson = notFoundFor('Job not found');
const applicationNotFoundJson = notFoundFor('Application not found');
const resumeNotFoundJson = notFoundFor('Resume not found');
const resumeLockedJson = conflictFor('resume_locked', 'Resume is locked');
const skillNotFoundJson = notFoundFor('Skill not found');
const skillGroupNotFoundJson = notFoundFor('Skill group not found');

const COVER_LETTER_PATH = '/api/applications/:id/cover-letter';
const SKILL_PATH = '/api/skills/:id';
const FACT_PATH = '/api/facts/:key';

const conflictJson = (code: string, message: string) =>
  HttpResponse.json({ error: { code, message } }, { status: 409 });

const unknownSkillGroupJson = (group: string) =>
  HttpResponse.json(
    {
      error: {
        code: 'validation_error',
        message: `unknown skill group '${group}'`,
      },
    },
    { status: 422 },
  );

// Returns the normalized name, or an error Response when invalid or taken.
const resolveSkillGroupName = (raw: string): string | Response => {
  const name = normalizeSkillGroupName(raw);
  if (!isValidSkillGroupName(name)) {
    return HttpResponse.json(
      {
        error: {
          code: 'validation_error',
          message: 'group name must be a lowercase slug',
        },
      },
      { status: 422 },
    );
  }
  if (skillGroups.some((g) => g.name === name)) {
    return conflictJson('conflict', `skill group '${name}' already exists`);
  }
  return name;
};

function withApplication(job: Job): Job {
  const app = applications.find((a) => a.jobId === job.id);
  return {
    ...job,
    applicationId: app?.id ?? null,
    applicationStatus: app?.status ?? null,
  };
}

type JobPredicate = (job: Job) => boolean;

function listPredicate(
  values: readonly string[] | undefined,
  pick: (job: Job) => string,
): JobPredicate | null {
  if (values === undefined || values.length === 0) return null;
  const allowed = new Set(values);
  return (job) => allowed.has(pick(job));
}

function locationPredicate(
  locations: readonly string[] | undefined,
): JobPredicate | null {
  if (locations === undefined || locations.length === 0) return null;
  const needles = locations.map((loc) => loc.toLowerCase());
  return (job) =>
    needles.some((needle) => job.location.toLowerCase().includes(needle));
}

function applyProfilePreset(result: Job[], rules: Portfolio['filters']): Job[] {
  const predicates = [
    listPredicate(rules.levels, (j) => j.level),
    listPredicate(rules.areas, (j) => j.area),
    locationPredicate(rules.locations),
    rules.remoteOnly ? (j: Job) => j.remote : null,
  ];
  return predicates.reduce(
    (acc, predicate) => (predicate === null ? acc : acc.filter(predicate)),
    result,
  );
}

const EXACT_FILTERS: ReadonlyArray<{
  pick: (filter: JobFilter) => string | undefined;
  match: (job: Job, value: string) => boolean;
}> = [
  {
    pick: (filter) => filter.source,
    match: (job, value) => job.source === value,
  },
  {
    pick: (filter) => filter.level,
    match: (job, value) => job.level === value,
  },
  {
    pick: (filter) => filter.area,
    match: (job, value) => job.area === value,
  },
];

function filterJobsByParams(result: Job[], filter: JobFilter): Job[] {
  const locationNeedle = filter.location?.toLowerCase();
  const steps: JobPredicate[] = EXACT_FILTERS.flatMap(({ pick, match }) => {
    const value = pick(filter);
    return value === undefined ? [] : [(job: Job) => match(job, value)];
  });
  if (locationNeedle) {
    const needle = locationNeedle;
    steps.push((job) => job.location.toLowerCase().includes(needle));
  }
  if (filter.remoteOnly) steps.push((job) => job.remote);
  return steps.reduce((acc, predicate) => acc.filter(predicate), result);
}

function filterJobsByPresetAndAge(result: Job[], filter: JobFilter): Job[] {
  let scoped =
    filter.preset === 'profile' && portfolio !== null
      ? applyProfilePreset(result, portfolio.filters)
      : result;
  const maxAgeDays = filter.maxAgeDays;
  if (maxAgeDays !== undefined) {
    scoped = scoped.filter((job) => ageInDays(job.postedAt) <= maxAgeDays);
  }
  return scoped;
}

function filterJobs(filter: JobFilter): Job[] {
  const result = filterJobsByParams([...jobs], filter);
  return filterJobsByPresetAndAge(result, filter).toSorted(
    (a, b) =>
      new Date(b.postedAt ?? 0).getTime() - new Date(a.postedAt ?? 0).getTime(),
  );
}

function pageOf<T>(
  items: T[],
  params: URLSearchParams,
): { items: T[]; total: number } {
  const limit = Math.min(Math.max(Number(params.get('limit')) || 50, 1), 200);
  const offset = Math.max(Number(params.get('offset')) || 0, 0);
  return { items: items.slice(offset, offset + limit), total: items.length };
}

function ageBucket(days: number): string {
  if (days === Number.POSITIVE_INFINITY) return 'unknown';
  if (days < 1) return '<1d';
  if (days < 7) return '1-7d';
  if (days < 30) return '7-30d';
  return '>30d';
}

function increment(acc: Record<string, number>, key: string) {
  acc[key] = (acc[key] ?? 0) + 1;
}

function countByKey(
  items: readonly Job[],
  key: (job: Job) => string,
): Record<string, number> {
  const acc: Record<string, number> = {};
  for (const item of items) increment(acc, key(item));
  return acc;
}

function countByFilterResult(): Record<string, number> {
  const acc: Record<string, number> = {
    unevaluated: 0,
    passed: 0,
    filtered_level: 0,
    filtered_location: 0,
    filtered_area: 0,
    filtered_remote: 0,
    filtered_age: 0,
  };
  for (const job of jobs) increment(acc, job.filterResult);
  return acc;
}

function jobsByAgeBucket(): Record<string, number> {
  const acc: Record<string, number> = {};
  for (const job of jobs) {
    increment(acc, ageBucket(ageInDays(job.postedAt)));
  }
  return acc;
}

function applicationsByStatusCount(): Record<string, number> {
  const acc: Record<string, number> = {};
  for (const app of applications) increment(acc, app.status);
  return acc;
}

function jobStats() {
  return {
    total: jobs.length,
    bySource: countByKey(jobs, (j) => j.source),
    byLevel: countByKey(jobs, (j) => j.level),
    byArea: countByKey(jobs, (j) => j.area),
    filtered: countByFilterResult(),
    applicationsByStatus: applicationsByStatusCount(),
    jobsByAge: jobsByAgeBucket(),
  };
}

type SearchableDoc = PortfolioContent | ResumeDocument;

function basicsSearchParts(content: SearchableDoc): string[] {
  const basics = content.basics;
  return [
    basics.fullName,
    content.summary ?? '',
    basics.headline ?? '',
    basics.subtitle ?? '',
    ...(basics.links ?? []).map((link) => link.url),
  ];
}

function skillGroupSearchParts(content: SearchableDoc): string[] {
  const parts: string[] = [];
  for (const group of content.skillGroups ?? []) {
    parts.push(group.category, ...(group.items ?? []));
  }
  return parts;
}

function bulletSearchParts(bullet: ExperienceBullet): string[] {
  return [bullet.text, ...(bullet.skills ?? [])];
}

function experienceEntryParts(exp: ExperienceEntry): string[] {
  const parts = [exp.company, exp.role, exp.location ?? ''];
  for (const bullet of exp.bullets ?? []) {
    parts.push(...bulletSearchParts(bullet));
  }
  return parts;
}

function experienceSearchParts(content: SearchableDoc): string[] {
  return (content.experience ?? []).flatMap(experienceEntryParts);
}

function projectSearchParts(content: SearchableDoc): string[] {
  const parts: string[] = [];
  for (const project of content.projects ?? []) {
    parts.push(project.title, project.summary, ...(project.technologies ?? []));
  }
  return parts;
}

function docSearchText(content: SearchableDoc): string {
  const parts = [
    ...basicsSearchParts(content),
    ...skillGroupSearchParts(content),
    ...experienceSearchParts(content),
    ...projectSearchParts(content),
  ];
  return parts.join(' ').toLowerCase();
}

const MATCH_ALGORITHMS = ['keyword', 'tfidf', 'hybrid'] as const;

function requirementTokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter(Boolean);
}

function matchRequirement(req: Job['requirements'][number], haystack: string) {
  const matched = requirementTokens(req.text).some((token) =>
    haystack.includes(token),
  );
  return {
    text: req.text,
    weight: req.weight ?? 5,
    matched,
    score: matched ? 100 : 0,
  };
}

function weightedScore(matches: ReturnType<typeof matchRequirement>[]): number {
  const totalWeight = matches.reduce((sum, r) => sum + r.weight, 0);
  if (totalWeight === 0) return 0;
  const matchedWeight = matches
    .filter((r) => r.matched)
    .reduce((sum, r) => sum + r.weight, 0);
  return Math.round((matchedWeight / totalWeight) * 100);
}

function matchedTermTexts(
  matches: ReturnType<typeof matchRequirement>[],
  matched: boolean,
): string[] {
  return matches.filter((r) => r.matched === matched).map((r) => r.text);
}

function resolveAlgorithm(algorithm: string): MatchResult['algorithm'] {
  return (MATCH_ALGORITHMS as readonly string[]).includes(algorithm)
    ? (algorithm as MatchResult['algorithm'])
    : 'hybrid';
}

function computeMatch(
  job: Job,
  baselineDoc: SearchableDoc,
  algorithm: string,
  baseline: MatchResult['baseline'],
): MatchResult {
  const haystack = docSearchText(baselineDoc);
  const requirementMatches = job.requirements.map((req) =>
    matchRequirement(req, haystack),
  );
  const score = weightedScore(requirementMatches);
  return {
    score,
    algorithm: resolveAlgorithm(algorithm),
    baseline,
    components: {
      keyword: score,
      tfidf: score,
      skill_coverage: score,
    },
    matchedTerms: matchedTermTexts(requirementMatches, true),
    missingTerms: matchedTermTexts(requirementMatches, false),
    requirements: requirementMatches,
  };
}

function portfolioBaselineDoc(): {
  doc: PortfolioContent;
  locale: string;
} | null {
  if (portfolio === null) return null;
  const locales = Object.keys(portfolio.documents).toSorted();
  const locale = locales.includes('en') ? 'en' : (locales[0] ?? 'en');
  const doc = portfolio.documents[locale];
  return doc === undefined ? null : { doc, locale };
}

type MatchBaseline = {
  doc: SearchableDoc;
  baseline: MatchResult['baseline'];
};

function resumeBaseline(applicationId: number): MatchBaseline | null {
  const resume = resumes.find((r) => r.applicationId === applicationId);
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
    if (!applications.some((a) => a.id === applicationId)) {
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
  const job = jobs.find((j) => j.id === jobId);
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

function findApplication(id: number): Application | Response {
  return applications.find((a) => a.id === id) ?? applicationNotFoundJson();
}

function applicationResume(applicationId: number): Resume | undefined {
  return resumes.find((r) => r.applicationId === applicationId);
}

function resumeLocked(applicationId: number): boolean {
  const application = applications.find((a) => a.id === applicationId);
  return application === undefined || application.status !== 'saved';
}

const orEmpty = <T>(value: T[] | null | undefined): T[] => value ?? [];

function documentFromBody(body: ResumeDocument): ResumeDocument {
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

const INGESTION_SOURCES: Job['source'][] = [
  'remote',
  'solides',
  'empregos_com_br',
  'sine_bahia',
  'casa_do_trabalhador',
  'gupy',
  'google_jobs',
];

const INGESTION_FAILURES: Partial<Record<Job['source'], string>> = {
  sine_bahia: 'sine_bahia: candidate-login-gated portal; no public feed',
  gupy: 'gupy: per-company career pages; needs a configured company list',
  google_jobs:
    'google_jobs: requires a configured Google Cloud API key (not enabled)',
};

function mockIngestionRun(source: Job['source']): IngestionRun {
  const now = new Date().toISOString();
  const error = INGESTION_FAILURES[source];
  const ok = error === undefined;
  return {
    id: nextIngestionRunId++,
    startedAt: now,
    finishedAt: now,
    createdAt: now,
    source,
    status: ok ? 'succeeded' : 'failed',
    fetched: ok ? 25 : 0,
    inserted: ok ? 3 : 0,
    updated: ok ? 22 : 0,
    failed: 0,
    error: error ?? null,
  };
}

const ACTIVE_APPLY_STATUSES: ReadonlySet<ApplyRun['status']> = new Set([
  'queued',
  'inspecting',
  'ready_for_review',
  'approved',
  'awaiting_fill',
  'filling',
  'filled',
  'needs_human',
]);

/** Mirrors the backend `_PROVIDER_HOSTS` host→provider detection. */
const APPLY_PROVIDER_HOSTS: ReadonlyArray<
  readonly [string, ApplyRun['provider']]
> = [
  ['greenhouse.io', 'greenhouse'],
  ['lever.co', 'lever'],
  ['ashbyhq.com', 'ashby'],
  ['workable.com', 'workable'],
  ['smartrecruiters.com', 'smartrecruiters'],
  ['vagas.solides.com.br', 'solides'],
];

/** Providers the mock ATS cannot inspect → generic checklist (ADR 0037). */
const GENERIC_APPLY_PROVIDERS: ReadonlySet<ApplyRun['provider']> = new Set([
  'lever',
  'ashby',
  'smartrecruiters',
  'solides',
  'generic',
  'unknown',
]);

function detectApplyProvider(url: string): ApplyRun['provider'] {
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return 'unknown';
  }
  for (const [suffix, provider] of APPLY_PROVIDER_HOSTS) {
    if (host === suffix || host.endsWith(`.${suffix}`)) return provider;
  }
  return 'unknown';
}

/** Simulates the apply worker draining the queue on read (demo mode). */
function copyArtifactTexts(run: ApplyRun) {
  for (const name of Object.keys(run.artifacts)) {
    const canned = applyArtifactTexts.get(`1:${name}`);
    if (canned !== undefined) {
      applyArtifactTexts.set(`${run.id}:${name}`, canned);
    }
  }
}

function inspectApplyRun(
  run: ApplyRun,
  template: ApplyRun,
  now: string,
): ApplyRun {
  const generic = GENERIC_APPLY_PROVIDERS.has(run.provider);
  const source = generic ? genericApplyTemplate : template;
  const inspected: ApplyRun = {
    ...run,
    status: 'ready_for_review',
    attempt: run.attempt + 1,
    formFields: source.formFields,
    proposedAnswers: { ...source.proposedAnswers },
    artifacts: { ...source.artifacts },
    result: generic ? { formSource: 'generic' } : null,
    updatedAt: now,
  };
  copyArtifactTexts(inspected);
  return inspected;
}

function drainApplyRuns() {
  const template = seedApplyRuns[0];
  if (template === undefined) return;
  const now = new Date().toISOString();
  applyRuns = applyRuns.map((run) => {
    if (run.status === 'queued' || run.status === 'inspecting') {
      return inspectApplyRun(run, template, now);
    }
    // `approved` runs park: submission is manual (ADR 0032) - the mock
    // worker never advances them.
    return run;
  });
}

/** Mirrors the backend `mark_submitted` review action (no ATS call). */
function markApplyRunSubmitted(run: ApplyRun, now: string): ApplyRun {
  const application = applications.find((a) => a.id === run.applicationId);
  if (application !== undefined && application.status === 'saved') {
    application.status = 'applied';
    application.appliedAt = now.slice(0, 10);
    application.statusChangedAt = now;
    pushAppEvent(application.id, 'status_changed', {
      from: 'saved',
      to: 'applied',
    });
  }
  pushAppEvent(run.applicationId, 'apply_submitted', {
    run_id: run.id,
    via: 'manual',
  });
  return {
    ...run,
    status: 'submitted',
    submittedAt: now,
    result: { ...run.result, submittedBy: 'manual' },
    updatedAt: now,
  };
}

function findApplyRun(id: number): ApplyRun | Response {
  drainApplyRuns();
  const run = applyRuns.find((r) => r.id === id);
  return run ?? notFoundJson('Apply run not found');
}

function applyReviewError(status: number, code: string, message: string) {
  return HttpResponse.json({ error: { code, message } }, { status });
}

function unansweredRequiredFields(run: ApplyRun) {
  return run.formFields.filter(
    (field) =>
      field.required &&
      (run.proposedAnswers[field.key] === undefined ||
        run.proposedAnswers[field.key]?.source === 'none'),
  );
}

function firstInvalidOptionKey(run: ApplyRun): string | null {
  for (const field of run.formFields) {
    const answer = run.proposedAnswers[field.key];
    if (field.options.length === 0 || answer === undefined) continue;
    const invalid = answer.value
      .split(',')
      .map((part) => part.trim())
      .filter((part) => !field.options.includes(part));
    if (invalid.length > 0) return field.key;
  }
  return null;
}

function approveApplyRun(run: ApplyRun, now: string): ApplyRun | Response {
  if (run.status !== 'ready_for_review') {
    return conflictJson('invalid_transition', 'Run is not ready for review');
  }
  const missing = unansweredRequiredFields(run);
  if (missing.length > 0) {
    return applyReviewError(
      422,
      'validation_failed',
      `required fields unanswered: ${missing.map((f) => f.key).join(', ')}`,
    );
  }
  const invalidKey = firstInvalidOptionKey(run);
  if (invalidKey !== null) {
    return applyReviewError(
      422,
      'validation_failed',
      `answer for '${invalidKey}' is not one of the allowed options`,
    );
  }
  pushAppEvent(run.applicationId, 'apply_approved', { run_id: run.id });
  return { ...run, status: 'approved', updatedAt: now };
}

function collectAnswerEdits(
  run: ApplyRun,
  answers: Record<string, string>,
): Map<string, string> | Response {
  const known = new Set(run.formFields.map((f) => f.key));
  const edits = new Map<string, string>();
  for (const [key, value] of Object.entries(answers)) {
    if (!known.has(key)) {
      return applyReviewError(
        422,
        'validation_failed',
        `unknown form field '${key}'`,
      );
    }
    edits.set(key, value.trim());
  }
  return edits;
}

const manualAnswer = (value: string): ProposedAnswer => ({
  value,
  source: 'manual',
  confidence: 1,
});

function mergeExistingAnswers(
  run: ApplyRun,
  edits: Map<string, string>,
  proposedAnswers: Record<string, ProposedAnswer>,
) {
  for (const [key, answer] of Object.entries(run.proposedAnswers)) {
    const edit = edits.get(key);
    if (edit === '') continue;
    proposedAnswers[key] = edit === undefined ? answer : manualAnswer(edit);
  }
}

function mergeNewAnswers(
  run: ApplyRun,
  edits: Map<string, string>,
  proposedAnswers: Record<string, ProposedAnswer>,
) {
  for (const [key, edit] of edits) {
    if (edit !== '' && run.proposedAnswers[key] === undefined) {
      proposedAnswers[key] = manualAnswer(edit);
    }
  }
}

function mergeAnswerEdits(
  run: ApplyRun,
  edits: Map<string, string>,
): Record<string, ProposedAnswer> {
  const proposedAnswers: Record<string, ProposedAnswer> = {};
  mergeExistingAnswers(run, edits, proposedAnswers);
  mergeNewAnswers(run, edits, proposedAnswers);
  return proposedAnswers;
}

function isEditableApplyRun(run: ApplyRun, hadAnswers: boolean): boolean {
  return (
    run.status === 'ready_for_review' ||
    (run.status === 'needs_human' && hadAnswers)
  );
}

function editApplyRun(
  run: ApplyRun,
  answers: Record<string, string> | null | undefined,
  now: string,
): ApplyRun | Response {
  const hadAnswers = answers !== undefined && answers !== null;
  if (!isEditableApplyRun(run, hadAnswers)) {
    return conflictJson('invalid_transition', 'Run cannot be edited');
  }
  const edits = collectAnswerEdits(run, answers ?? {});
  if (edits instanceof Response) return edits;
  return {
    ...run,
    status: hadAnswers ? 'ready_for_review' : run.status,
    proposedAnswers: mergeAnswerEdits(run, edits),
    error: null,
    updatedAt: now,
  };
}

function markSubmittedForReview(
  run: ApplyRun,
  now: string,
): ApplyRun | Response {
  // Backend accepts manual submit from `approved` and `filled` (ADR 0032).
  if (run.status !== 'approved' && run.status !== 'filled') {
    return conflictJson('invalid_transition', 'Run is not approved');
  }
  return markApplyRunSubmitted(run, now);
}

/** Mirrors the backend `fill_with_extension` review action. */
function requestExtensionFill(run: ApplyRun, now: string): ApplyRun | Response {
  if (run.status !== 'ready_for_review') {
    return conflictJson('invalid_transition', 'Run is not ready for review');
  }
  pushAppEvent(run.applicationId, 'apply_fill_requested', { run_id: run.id });
  return { ...run, status: 'awaiting_fill', updatedAt: now };
}

function rejectApplyRun(run: ApplyRun, now: string): ApplyRun | Response {
  if (run.status !== 'ready_for_review' && run.status !== 'needs_human') {
    return conflictJson('invalid_transition', 'Run cannot be rejected');
  }
  pushAppEvent(run.applicationId, 'apply_rejected', { run_id: run.id });
  return { ...run, status: 'skipped', updatedAt: now };
}

function retryApplyRun(run: ApplyRun, now: string): ApplyRun | Response {
  if (run.status !== 'failed' && run.status !== 'needs_human') {
    return conflictJson('invalid_transition', 'Run cannot be retried');
  }
  return { ...run, status: 'queued', error: null, updatedAt: now };
}

function rejectOrRetryRun(
  run: ApplyRun,
  body: ApplyRunReview,
  now: string,
): ApplyRun | Response | undefined {
  if (body.action === 'reject') return rejectApplyRun(run, now);
  if (body.action === 'retry') return retryApplyRun(run, now);
  return undefined;
}

function nextRunForReview(
  run: ApplyRun,
  body: ApplyRunReview,
  now: string,
): ApplyRun | Response {
  if (body.action === 'approve') return approveApplyRun(run, now);
  if (body.action === 'fill_with_extension') {
    return requestExtensionFill(run, now);
  }
  if (body.action === 'mark_submitted') return markSubmittedForReview(run, now);
  const terminal = rejectOrRetryRun(run, body, now);
  if (terminal !== undefined) return terminal;
  return editApplyRun(run, body.answers, now);
}

const REDRAFT_TEXTS = [
  'I am excited about this opportunity and would love to contribute my experience to the team.',
  'This role aligns closely with my background, and I am eager to bring my skills to your company.',
  'I believe my experience makes me a strong fit, and I would welcome the chance to discuss it further.',
];

function isRedraftableRun(run: ApplyRun): boolean {
  return (
    run.status === 'ready_for_review' ||
    (run.status === 'needs_human' && run.formFields.length > 0)
  );
}

function redraftText(): string {
  redraftSeq += 1;
  return (
    REDRAFT_TEXTS[redraftSeq % REDRAFT_TEXTS.length] ?? REDRAFT_TEXTS[0] ?? ''
  );
}

function redraftAnswer(answer: ProposedAnswer): ProposedAnswer {
  if (answer.source !== 'ai') return answer;
  return { ...answer, value: redraftText(), confidence: 0.6 };
}

function redraftApplyRun(
  run: ApplyRun,
  now: string,
  fieldKey: string | undefined,
): ApplyRun | Response {
  if (!isRedraftableRun(run)) {
    return conflictJson('invalid_transition', 'Run cannot be redrafted');
  }
  const answers = { ...run.proposedAnswers };
  const keys = fieldKey === undefined ? Object.keys(answers) : [fieldKey];
  for (const key of keys) {
    const answer = answers[key];
    if (answer !== undefined) {
      answers[key] = redraftAnswer(answer);
    }
  }
  return { ...run, proposedAnswers: answers, updatedAt: now };
}

function applyRunReview(
  run: ApplyRun,
  body: ApplyRunReview,
): ApplyRun | Response {
  const next = nextRunForReview(run, body, new Date().toISOString());
  if (next instanceof Response) return next;
  applyRuns = applyRuns.map((r) => (r.id === run.id ? next : r));
  return next;
}

function isSolidesHost(host: string): boolean {
  return (
    host === 'vagas.solides.com.br' || host.endsWith('.vagas.solides.com.br')
  );
}

function solidesVacancyId(parsed: URL, segments: string[]): string | null {
  const vacancyId = segments[1];
  const valid =
    segments[0] === 'vaga' &&
    vacancyId !== undefined &&
    /^\d+$/.test(vacancyId);
  if (!isSolidesHost(parsed.hostname.toLowerCase()) || !valid) {
    return null;
  }
  return vacancyId;
}

/** Sólides vaga page → /curriculo wizard URL, or null when unparseable. */
function solidesCurriculoUrl(jobUrl: string): string | null {
  try {
    const parsed = new URL(jobUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const vacancyId = solidesVacancyId(parsed, segments);
    if (vacancyId !== null) {
      return `https://perfil.vagas.solides.com.br/curriculo?vacancyId=${vacancyId}`;
    }
  } catch {
    // Fall through to the job URL.
  }
  return null;
}

/** Mirrors backend `apply_url_for`: Sólides vaga pages → /curriculo wizard. */
function mockApplyUrl(run: ApplyRun): string {
  const job = jobs.find((j) => j.id === run.jobId);
  const jobUrl = job?.url ?? '';
  if (run.provider === 'solides') {
    const curriculo = solidesCurriculoUrl(jobUrl);
    if (curriculo !== null) return curriculo;
  }
  return jobUrl;
}

/** Flat canonical-slot map for the copy-paste view (non-file answers). */
function mockFillSlots(run: ApplyRun): Record<string, string> {
  const slots: Record<string, string> = {};
  for (const field of run.formFields) {
    if (field.kind === 'file') continue;
    const answer = run.proposedAnswers[field.key];
    if (answer !== undefined && answer.value.trim() !== '') {
      slots[field.key] = answer.value;
    }
  }
  return slots;
}

function jobFilterFromParams(params: URLSearchParams): JobFilter {
  const remoteOnly = params.get('remoteOnly');
  const maxAgeDays = params.get('maxAgeDays');
  return {
    source: or(params.get('source') as JobFilter['source'], undefined),
    level: or(params.get('level') as JobFilter['level'], undefined),
    location: or(params.get('location'), undefined),
    area: or(params.get('area') as JobFilter['area'], undefined),
    remoteOnly: remoteOnly === null ? undefined : remoteOnly === 'true',
    maxAgeDays: maxAgeDays ? Number(maxAgeDays) : undefined,
    preset: or(params.get('preset') as JobFilter['preset'], undefined),
  };
}

function listJobsHandler({ request }: { request: Request }) {
  const params = new URL(request.url).searchParams;
  const { items, total } = pageOf(
    filterJobs(jobFilterFromParams(params)),
    params,
  );
  return HttpResponse.json({ jobs: items.map(withApplication), total });
}

function applicationFromBody(body: ApplicationCreate): Application | Response {
  if (applications.some((a) => a.jobId === body.jobId)) {
    return conflictJson('conflict', 'Application already exists');
  }
  const now = new Date().toISOString();
  const app: Application = {
    id: nextApplicationId++,
    status: or(body.status, 'saved'),
    notes: or(body.notes, null),
    appliedAt: or(body.appliedAt, null),
    followUpAt: or(body.followUpAt, null),
    tags: or(body.tags, []),
    portfolioId: or(portfolio?.id, 1),
    statusChangedAt: now,
    createdAt: now,
    jobId: body.jobId,
  };
  applications.push(app);
  eventsForApp(app.id);
  pushAppEvent(app.id, 'created', { status: app.status });
  return app;
}

function buildInterview(
  body: InterviewCreate,
  applicationId: number,
  now: string,
): Interview {
  return {
    id: nextInterviewId++,
    applicationId,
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
}

function buildContact(body: ContactCreate, now: string): Contact {
  return {
    id: nextContactId++,
    name: body.name,
    email: or(body.email, null),
    phone: or(body.phone, null),
    linkedinUrl: or(body.linkedinUrl, null),
    company: or(body.company, null),
    role: or(body.role, null),
    notes: or(body.notes, null),
    createdAt: now,
    updatedAt: now,
  };
}

function buildOffer(
  applicationId: number,
  body: OfferCreate,
  now: string,
): Offer {
  return {
    id: nextOfferId++,
    applicationId,
    status: or(body.status, 'received'),
    currency: body.currency.toUpperCase(),
    salaryMin: or(body.salaryMin, null),
    salaryMax: or(body.salaryMax, null),
    equityNotes: or(body.equityNotes, null),
    benefitsNotes: or(body.benefitsNotes, null),
    decidedAt: or(body.decidedAt, null),
    notes: or(body.notes, null),
    createdAt: now,
    updatedAt: now,
  };
}

function resumeFields(existing: Resume | undefined, now: string) {
  if (existing === undefined) {
    return {
      id: nextResumeId++,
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
    resumes = resumes.map((r) => (r.id === resume.id ? resume : r));
  } else {
    resumes.push(resume);
  }
  return resume;
}

function letterFields(existing: CoverLetter | undefined, now: string) {
  return {
    id: existing?.id ?? nextCoverLetterId++,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

function upsertCoverLetter(
  applicationId: number,
  body: CoverLetterUpsert,
): CoverLetter {
  const now = new Date().toISOString();
  const existing = coverLetters.find((l) => l.applicationId === applicationId);
  const letter: CoverLetter = {
    applicationId,
    locale: body.locale,
    subject: or(body.subject, null),
    bodyText: body.bodyText,
    ...letterFields(existing, now),
  };
  if (existing) {
    coverLetters = coverLetters.map((l) => (l.id === letter.id ? letter : l));
  } else {
    coverLetters.push(letter);
  }
  return letter;
}

function portfolioContentFromBody(
  body: PortfolioDocumentWrite,
): PortfolioContent {
  return {
    basics: body.basics,
    summary: body.summary,
    summarySkills: body.summarySkills,
    experience: orEmpty(body.experience),
    skillGroups: orEmpty(body.skillGroups),
    projects: orEmpty(body.projects),
    languages: orEmpty(body.languages),
  };
}

const emptyPortfolioFilters = (): Portfolio['filters'] => ({
  levels: [],
  areas: [],
  locations: [],
  remoteOnly: false,
});

function portfolioFiltersFor(
  body: PortfolioDocumentWrite,
): Portfolio['filters'] {
  return body.filters ?? portfolio?.filters ?? emptyPortfolioFilters();
}

function upsertPortfolioDocument(body: PortfolioDocumentWrite): Portfolio {
  const now = new Date().toISOString();
  const current = portfolio;
  portfolio = {
    id: current === null ? 1 : current.id,
    filters: portfolioFiltersFor(body),
    documents: {
      ...(current === null ? {} : current.documents),
      [body.locale]: portfolioContentFromBody(body),
    },
    createdAt: current === null ? now : current.createdAt,
    updatedAt: now,
  };
  return portfolio;
}

function applySkillRename(skill: Skill, body: SkillPatch): Response | null {
  if (body.name == null) return null;
  const name = body.name.trim().replace(/\s+/g, ' ');
  const clash = skills.some(
    (s) => s.id !== skill.id && skillNameKey(s.name) === skillNameKey(name),
  );
  if (clash) {
    return conflictJson('conflict', `skill '${name}' already exists`);
  }
  skill.name = name;
  return null;
}

function applySkillGroupChange(
  skill: Skill,
  group: string | null | undefined,
): Response | null {
  if (group == null) return null;
  if (!skillGroups.some((g) => g.name === group)) {
    return unknownSkillGroupJson(group);
  }
  skill.group = group;
  return null;
}

export const handlers = [
  http.get('/api/ingestion/runs', ({ request }) => {
    const { items, total } = pageOf(
      ingestionRuns.toSorted((a, b) => b.id - a.id),
      new URL(request.url).searchParams,
    );
    return HttpResponse.json({ runs: items, total });
  }),

  http.post('/api/ingestion/runs', async ({ request }) => {
    const body = (await request.json()) as IngestionRunTrigger;
    const sources =
      body.source !== undefined && body.source !== null
        ? [body.source]
        : INGESTION_SOURCES;
    const created = sources.map(mockIngestionRun);
    ingestionRuns = [...created, ...ingestionRuns];
    return HttpResponse.json(
      { runs: created, total: created.length },
      { status: 201 },
    );
  }),

  http.get('/api/jobs/stats', () => HttpResponse.json(jobStats())),

  http.get('/api/jobs', listJobsHandler),

  http.post('/api/jobs', async ({ request }) => {
    const body = (await request.json()) as JobCreate;
    const duplicate = jobs.find(
      (j) =>
        j.url === body.url ||
        (body.externalId != null &&
          j.source === body.source &&
          j.externalId === body.externalId),
    );
    if (duplicate) {
      return conflictJson('conflict', 'Job already exists');
    }
    const job = toJob(body, nextJobId++);
    jobs.push(job);
    return HttpResponse.json(withApplication(job), { status: 201 });
  }),

  http.get('/api/jobs/duplicates', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const limit = Math.min(Math.max(Number(params.get('limit')) || 50, 1), 200);
    const byKey = new Map<string, number[]>();
    for (const job of jobs) {
      const key = `${job.company.trim().toLowerCase()}|${job.title
        .trim()
        .toLowerCase()}`;
      byKey.set(key, [...(byKey.get(key) ?? []), job.id]);
    }
    const groups = [...byKey.entries()]
      .filter(([, jobIds]) => jobIds.length > 1)
      .map(([canonicalKey, jobIds]) => ({ canonicalKey, jobIds }))
      .slice(0, limit);
    return HttpResponse.json({ groups });
  }),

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

  http.get('/api/jobs/:id', ({ params }) => {
    const job = jobs.find((j) => j.id === Number(params.id));
    if (!job) {
      return jobNotFoundJson();
    }
    return HttpResponse.json(withApplication(job));
  }),

  http.patch('/api/jobs/:id', async ({ params, request }) => {
    const job = jobs.find((j) => j.id === Number(params.id));
    if (!job) {
      return jobNotFoundJson();
    }
    const body = (await request.json()) as JobPatch;
    Object.assign(job, body);
    return HttpResponse.json(withApplication(job));
  }),

  http.get('/api/applications', ({ request }) => {
    const params = new URL(request.url).searchParams;
    let result = [...applications];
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

  http.get('/api/applications/:id/interviews', ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const result = interviews
      .filter((i) => i.applicationId === app.id)
      .toSorted((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    const { items, total } = pageOf(result, new URL(request.url).searchParams);
    return HttpResponse.json({ interviews: items, total });
  }),

  http.post('/api/applications/:id/interviews', async ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const body = (await request.json()) as InterviewCreate;
    const interview = buildInterview(body, app.id, new Date().toISOString());
    interviews.push(interview);
    return HttpResponse.json(interview, { status: 201 });
  }),

  http.patch('/api/interviews/:id', async ({ params, request }) => {
    const interview = interviews.find((i) => i.id === Number(params.id));
    if (!interview) {
      return notFoundJson('Interview not found');
    }
    const body = (await request.json()) as InterviewUpdate;
    Object.assign(interview, body, { updatedAt: new Date().toISOString() });
    return HttpResponse.json(interview);
  }),

  http.delete('/api/interviews/:id', ({ params }) => {
    const index = interviews.findIndex((i) => i.id === Number(params.id));
    if (index === -1) {
      return notFoundJson('Interview not found');
    }
    interviews.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/contacts', ({ request }) => {
    const { items, total } = pageOf(
      contacts.toSorted((a, b) => a.name.localeCompare(b.name)),
      new URL(request.url).searchParams,
    );
    return HttpResponse.json({ contacts: items, total });
  }),

  http.post('/api/contacts', async ({ request }) => {
    const body = (await request.json()) as ContactCreate;
    const contact = buildContact(body, new Date().toISOString());
    contacts.push(contact);
    return HttpResponse.json(contact, { status: 201 });
  }),

  http.get('/api/applications/:id/contacts', ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const result: ApplicationContact[] = applicationContacts
      .filter((link) => link.applicationId === app.id)
      .flatMap((link) => {
        const contact = contacts.find((c) => c.id === link.contactId);
        return contact === undefined
          ? []
          : [
              {
                applicationId: app.id,
                contact,
                isPrimary: link.isPrimary,
              },
            ];
      });
    return HttpResponse.json(result);
  }),

  http.post(
    '/api/applications/:id/contacts/:contactId',
    ({ params, request }) => {
      const app = findApplication(Number(params.id));
      if (app instanceof Response) return app;
      const contactId = Number(params.contactId);
      const contact = contacts.find((c) => c.id === contactId);
      if (!contact) {
        return notFoundJson('Contact not found');
      }
      if (
        applicationContacts.some(
          (link) =>
            link.applicationId === app.id && link.contactId === contactId,
        )
      ) {
        return conflictJson('conflict', 'Contact already linked');
      }
      const primary =
        new URL(request.url).searchParams.get('primary') === 'true';
      applicationContacts.push({
        applicationId: app.id,
        contactId,
        isPrimary: primary,
      });
      return HttpResponse.json(
        { applicationId: app.id, contact, isPrimary: primary },
        { status: 201 },
      );
    },
  ),

  http.delete('/api/applications/:id/contacts/:contactId', ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const contactId = Number(params.contactId);
    const index = applicationContacts.findIndex(
      (link) => link.applicationId === app.id && link.contactId === contactId,
    );
    if (index === -1) {
      return notFoundJson('Contact link not found');
    }
    applicationContacts.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/applications/:id/offers', ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const result = offers.filter((o) => o.applicationId === app.id);
    const { items, total } = pageOf(result, new URL(request.url).searchParams);
    return HttpResponse.json({ offers: items, total });
  }),

  http.post('/api/applications/:id/offers', async ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const body = (await request.json()) as OfferCreate;
    const offer = buildOffer(app.id, body, new Date().toISOString());
    offers.push(offer);
    return HttpResponse.json(offer, { status: 201 });
  }),

  http.patch('/api/offers/:id', async ({ params, request }) => {
    const offer = offers.find((o) => o.id === Number(params.id));
    if (!offer) {
      return notFoundJson('Offer not found');
    }
    const body = (await request.json()) as OfferUpdate;
    Object.assign(offer, body, { updatedAt: new Date().toISOString() });
    return HttpResponse.json(offer);
  }),

  http.delete('/api/offers/:id', ({ params }) => {
    const index = offers.findIndex((o) => o.id === Number(params.id));
    if (index === -1) {
      return notFoundJson('Offer not found');
    }
    offers.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(COVER_LETTER_PATH, ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const letter = coverLetters.find((l) => l.applicationId === app.id);
    if (!letter) {
      return notFoundJson('Cover letter not found');
    }
    return HttpResponse.json(letter);
  }),

  http.put(COVER_LETTER_PATH, async ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const body = (await request.json()) as CoverLetterUpsert;
    const letter = upsertCoverLetter(app.id, body);
    return HttpResponse.json(letter);
  }),

  http.delete(COVER_LETTER_PATH, ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const index = coverLetters.findIndex((l) => l.applicationId === app.id);
    if (index === -1) {
      return notFoundJson('Cover letter not found');
    }
    coverLetters.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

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

  http.get('/api/resumes', ({ request }) => {
    const { items, total } = pageOf(
      resumes.toSorted((a, b) => b.id - a.id),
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
      id: nextResumeId++,
      applicationId: body.applicationId,
      ...documentFromBody(body),
      submittedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    resumes.push(resume);
    return HttpResponse.json(resume, { status: 201 });
  }),

  http.get('/api/resumes/:id', ({ params }) => {
    const resume = resumes.find((r) => r.id === Number(params.id));
    if (!resume) {
      return resumeNotFoundJson();
    }
    return HttpResponse.json(resume);
  }),

  http.put('/api/resumes/:id', async ({ params, request }) => {
    const resume = resumes.find((r) => r.id === Number(params.id));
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
    resumes = resumes.map((r) => (r.id === updated.id ? updated : r));
    return HttpResponse.json(updated);
  }),

  http.get('/api/portfolio', () => {
    if (portfolio === null) {
      return notFoundJson('Portfolio not found');
    }
    return HttpResponse.json(portfolio);
  }),

  http.put('/api/portfolio', async ({ request }) => {
    const body = (await request.json()) as PortfolioDocumentWrite;
    const portfolioDoc = upsertPortfolioDocument(body);
    return HttpResponse.json(portfolioDoc);
  }),

  http.get('/api/skills', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const group = params.get('group');
    let result = [...skills];
    if (group !== null) result = result.filter((s) => s.group === group);
    result.sort(
      (a, b) =>
        skillNameKey(a.name).localeCompare(skillNameKey(b.name)) || a.id - b.id,
    );
    const { items, total } = pageOf(result, params);
    return HttpResponse.json({ skills: items, total });
  }),

  http.post('/api/skills', async ({ request }) => {
    const body = (await request.json()) as SkillCreate;
    const name = body.name.trim().replace(/\s+/g, ' ');
    if (!skillGroups.some((g) => g.name === body.group)) {
      return unknownSkillGroupJson(body.group);
    }
    if (skills.some((s) => skillNameKey(s.name) === skillNameKey(name))) {
      return conflictJson('conflict', `skill '${name}' already exists`);
    }
    const now = new Date().toISOString();
    const skill: Skill = {
      id: nextSkillId++,
      name,
      group: body.group,
      labels: body.labels ?? {},
      createdAt: now,
      updatedAt: now,
    };
    skills.push(skill);
    return HttpResponse.json(skill, { status: 201 });
  }),

  http.get(SKILL_PATH, ({ params }) => {
    const skill = skills.find((s) => s.id === Number(params.id));
    if (!skill) {
      return skillNotFoundJson();
    }
    return HttpResponse.json(skill);
  }),

  http.patch(SKILL_PATH, async ({ params, request }) => {
    const skill = skills.find((s) => s.id === Number(params.id));
    if (!skill) {
      return skillNotFoundJson();
    }
    const body = (await request.json()) as SkillPatch;
    const renameError = applySkillRename(skill, body);
    if (renameError) return renameError;
    const groupError = applySkillGroupChange(skill, body.group);
    if (groupError) return groupError;
    if (body.labels != null) skill.labels = { ...body.labels };
    skill.updatedAt = new Date().toISOString();
    return HttpResponse.json(skill);
  }),

  http.delete(SKILL_PATH, ({ params }) => {
    const index = skills.findIndex((s) => s.id === Number(params.id));
    if (index === -1) {
      return skillNotFoundJson();
    }
    skills.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/facts', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const category = params.get('category');
    const result =
      category === null
        ? [...profileFacts]
        : profileFacts.filter((f) => f.category === category);
    const { items, total } = pageOf(result, params);
    return HttpResponse.json({ facts: items, total });
  }),

  http.get(FACT_PATH, ({ params }) => {
    const fact = profileFacts.find((f) => f.key === params.key);
    if (!fact) {
      return notFoundJson('Profile fact not found');
    }
    return HttpResponse.json(fact);
  }),

  http.put(FACT_PATH, async ({ params, request }) => {
    const body = (await request.json()) as ProfileFactUpsert;
    const key = String(params.key).toLowerCase();
    const now = new Date().toISOString();
    const existing = profileFacts.find((f) => f.key === key);
    const fact: ProfileFact = {
      key,
      category: body.category,
      value: body.value,
      sensitivity: body.sensitivity ?? 'normal',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    profileFacts = [
      ...profileFacts.filter((f) => f.key !== key),
      fact,
    ].toSorted((a, b) => a.key.localeCompare(b.key));
    return HttpResponse.json(fact);
  }),

  http.delete(FACT_PATH, ({ params }) => {
    const index = profileFacts.findIndex((f) => f.key === params.key);
    if (index === -1) {
      return notFoundJson('Profile fact not found');
    }
    profileFacts.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/skill-groups', () => {
    return HttpResponse.json({
      groups: skillGroups.map((group) => ({
        ...group,
        skillCount: skills.filter((s) => s.group === group.name).length,
      })),
    });
  }),

  http.post('/api/skill-groups', async ({ request }) => {
    const body = (await request.json()) as SkillGroupCreate;
    const resolved = resolveSkillGroupName(body.name);
    if (resolved instanceof Response) return resolved;
    const now = new Date().toISOString();
    const group: SkillGroupDefinition = {
      name: resolved,
      position: skillGroups.length,
      skillCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    skillGroups = [...skillGroups, group];
    return HttpResponse.json(group, { status: 201 });
  }),

  http.patch('/api/skill-groups/:group', async ({ params, request }) => {
    const group = skillGroups.find((g) => g.name === String(params.group));
    if (!group) {
      return skillGroupNotFoundJson();
    }
    const body = (await request.json()) as SkillGroupRename;
    const resolved = resolveSkillGroupName(body.name);
    if (resolved instanceof Response) return resolved;
    const name = resolved;
    const previous = group.name;
    group.name = name;
    group.updatedAt = new Date().toISOString();
    for (const skill of skills) {
      if (skill.group === previous) skill.group = name;
    }
    const labelEntry = skillGroupLabels.find((e) => e.group === previous);
    if (labelEntry) labelEntry.group = name;
    return HttpResponse.json({
      ...group,
      skillCount: skills.filter((s) => s.group === name).length,
    });
  }),

  http.delete('/api/skill-groups/:group', ({ params }) => {
    const name = String(params.group);
    const index = skillGroups.findIndex((g) => g.name === name);
    if (index === -1) {
      return skillGroupNotFoundJson();
    }
    if (skills.some((s) => s.group === name)) {
      return conflictJson('conflict', `skill group '${name}' still has skills`);
    }
    skillGroups.splice(index, 1);
    skillGroupLabels = skillGroupLabels.filter((e) => e.group !== name);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/skill-group-labels', () => {
    return HttpResponse.json({
      groups: skillGroups.map((group) => {
        const entry = skillGroupLabels.find((e) => e.group === group.name);
        return {
          group: group.name,
          labels: { ...entry?.labels },
        };
      }),
    });
  }),

  http.put('/api/skill-group-labels/:group', async ({ params, request }) => {
    const group = String(params.group);
    const entry = skillGroupLabels.find((e) => e.group === group);
    if (!entry) {
      return skillGroupNotFoundJson();
    }
    const body = (await request.json()) as { labels: Record<string, string> };
    entry.labels = { ...body.labels };
    return HttpResponse.json({
      group: entry.group,
      labels: { ...entry.labels },
    });
  }),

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
      applyRuns.some(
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
    const job = jobs.find((j) => j.id === application.jobId);
    const run: ApplyRun = {
      id: nextApplyRunId++,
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
    applyRuns.push(run);
    pushAppEvent(application.id, 'apply_enqueued', { run_id: run.id });
    return HttpResponse.json(run, { status: 201 });
  }),

  http.get('/api/apply-runs', ({ request }) => {
    drainApplyRuns();
    const params = new URL(request.url).searchParams;
    let result = [...applyRuns].toSorted((a, b) => b.id - a.id);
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
    applyRuns = applyRuns.map((r) => (r.id === run.id ? outcome : r));
    return HttpResponse.json(outcome);
  }),

  http.get('/api/apply-runs/:id/artifacts/:name', ({ params }) => {
    const run = findApplyRun(Number(params.id));
    if (run instanceof Response) return run;
    const name = String(params.name);
    if (!(name in run.artifacts)) {
      return notFoundJson('Artifact not found');
    }
    const artifact = applyArtifactTexts.get(`${run.id}:${name}`);
    if (artifact === undefined) {
      return notFoundJson('Artifact not found');
    }
    return HttpResponse.json(artifact);
  }),
];

// Appended last by the browser worker in production builds only: any /api/*
// request without a real handler fails as a network error, so the public demo
// can never reach the backend. First-match wins, so real handlers take
// precedence.
export const unhandledApiGuard = http.all('/api/*', () => HttpResponse.error());
