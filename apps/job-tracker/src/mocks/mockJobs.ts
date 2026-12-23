import { HttpResponse, http } from 'msw/http';
import type {
  Job,
  JobCreate,
  JobFilter,
  JobPatch,
} from '../services/types/job';
import type { Portfolio } from '../services/types/portfolio';
import {
  ageInDays,
  conflictJson,
  jobNotFoundJson,
  or,
  pageLimit,
  pageOf,
} from './mockShared';
import { mockDb } from './mockState';
import { toJob } from './seeds/seedShared';

export function findJobById(id: unknown): Job | undefined {
  return mockDb.jobs.find((j) => j.id === Number(id));
}

export function withApplication(job: Job): Job {
  const app = mockDb.applications.find((a) => a.jobId === job.id);
  return {
    ...job,
    applicationId: app?.id ?? null,
    applicationStatus: app?.status ?? null,
  };
}

type JobPredicate = (job: Job) => boolean;

function csvPredicate(
  values: readonly string[] | undefined,
  pick: (job: Job) => string,
): JobPredicate | null {
  if (values === undefined || values.length === 0) return null;
  const allowed = new Set(values);
  return (job) => allowed.has(pick(job));
}

function locationListPredicate(
  locations: readonly string[] | undefined,
): JobPredicate | null {
  if (locations === undefined || locations.length === 0) return null;
  const needles = locations.map((loc) => loc.toLowerCase());
  return (job) =>
    needles.some((needle) => job.location.toLowerCase().includes(needle));
}

function profilePresetPredicate(rules: Portfolio['filters']): JobPredicate[] {
  return [
    csvPredicate(rules.levels, (j) => j.level),
    csvPredicate(rules.areas, (j) => j.area),
    locationListPredicate(rules.locations),
    rules.remoteOnly ? (j: Job) => j.remote : null,
  ].filter((p): p is JobPredicate => p !== null);
}

const EXACT_FILTER_KEYS = ['source', 'level', 'area'] as const;

function annotationPredicates(filter: JobFilter): JobPredicate[] {
  const predicates: JobPredicate[] = [];
  if (filter.favorite) predicates.push((job) => job.isFavorite === true);
  const discarded = filter.discarded ?? 'exclude';
  if (discarded === 'only') {
    predicates.push((job) => job.discardedAt != null);
  } else if (discarded === 'exclude') {
    predicates.push((job) => job.discardedAt == null);
  }
  return predicates;
}

function filterPredicates(filter: JobFilter): JobPredicate[] {
  const predicates = EXACT_FILTER_KEYS.flatMap((key) => {
    const value = filter[key];
    return value === undefined ? [] : [(job: Job) => job[key] === value];
  });
  const locationNeedle = filter.location?.toLowerCase();
  if (locationNeedle) {
    const needle = locationNeedle;
    predicates.push((job) => job.location.toLowerCase().includes(needle));
  }
  if (filter.remoteOnly) predicates.push((job) => job.remote);
  predicates.push(...annotationPredicates(filter));
  return predicates;
}

function applyPredicates(jobs: Job[], predicates: JobPredicate[]): Job[] {
  return predicates.reduce((acc, predicate) => acc.filter(predicate), jobs);
}

function filterJobs(filter: JobFilter): Job[] {
  let scoped = applyPredicates([...mockDb.jobs], filterPredicates(filter));
  if (filter.preset === 'profile' && mockDb.portfolio !== null) {
    scoped = applyPredicates(
      scoped,
      profilePresetPredicate(mockDb.portfolio.filters),
    );
  }
  const maxAgeDays = filter.maxAgeDays;
  if (maxAgeDays !== undefined) {
    scoped = scoped.filter((job) => ageInDays(job.postedAt) <= maxAgeDays);
  }
  return scoped.toSorted(
    (a, b) =>
      new Date(b.postedAt ?? 0).getTime() - new Date(a.postedAt ?? 0).getTime(),
  );
}

function jobFilterFromParams(params: URLSearchParams): JobFilter {
  const remoteOnly = params.get('remoteOnly');
  const maxAgeDays = params.get('maxAgeDays');
  const favorite = params.get('favorite');
  return {
    source: or(params.get('source') as JobFilter['source'], undefined),
    level: or(params.get('level') as JobFilter['level'], undefined),
    location: or(params.get('location'), undefined),
    area: or(params.get('area') as JobFilter['area'], undefined),
    remoteOnly: remoteOnly === null ? undefined : remoteOnly === 'true',
    maxAgeDays: maxAgeDays ? Number(maxAgeDays) : undefined,
    preset: or(params.get('preset') as JobFilter['preset'], undefined),
    favorite: favorite === null ? undefined : favorite === 'true',
    discarded: or(params.get('discarded') as JobFilter['discarded'], undefined),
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

export const jobCollectionHandlers = [
  http.get('/api/jobs', listJobsHandler),

  http.post('/api/jobs', async ({ request }) => {
    const body = (await request.json()) as JobCreate;
    const duplicate = mockDb.jobs.find(
      (j) =>
        j.url === body.url ||
        (body.externalId != null &&
          j.source === body.source &&
          j.externalId === body.externalId),
    );
    if (duplicate) {
      return conflictJson('conflict', 'Job already exists');
    }
    const job = toJob(body, mockDb.nextJobId++);
    mockDb.jobs.push(job);
    return HttpResponse.json(withApplication(job), { status: 201 });
  }),

  http.get('/api/jobs/duplicates', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const byKey = new Map<string, number[]>();
    for (const job of mockDb.jobs) {
      const key = `${job.company.trim().toLowerCase()}|${job.title
        .trim()
        .toLowerCase()}`;
      byKey.set(key, [...(byKey.get(key) ?? []), job.id]);
    }
    const groups = [...byKey.entries()]
      .filter(([, jobIds]) => jobIds.length > 1)
      .map(([canonicalKey, jobIds]) => ({ canonicalKey, jobIds }))
      .slice(0, pageLimit(params));
    return HttpResponse.json({ groups });
  }),
];

export const jobItemHandlers = [
  http.get('/api/jobs/:id', ({ params }) => {
    const job = findJobById(params.id);
    if (!job) {
      return jobNotFoundJson();
    }
    return HttpResponse.json(withApplication(job));
  }),

  http.patch('/api/jobs/:id', async ({ params, request }) => {
    const job = findJobById(params.id);
    if (!job) {
      return jobNotFoundJson();
    }
    const body = (await request.json()) as JobPatch;
    Object.assign(job, body);
    return HttpResponse.json(withApplication(job));
  }),
];
