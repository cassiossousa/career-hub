import { HttpResponse, http } from 'msw';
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
  pageOf,
} from './mockShared';
import { mockDb } from './mockState';
import { toJob } from './seeds/seedShared';

function findJobById(id: unknown): Job | undefined {
  return mockDb.jobs.find((j) => j.id === Number(id));
}

function withApplication(job: Job): Job {
  const app = mockDb.applications.find((a) => a.jobId === job.id);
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
    filter.preset === 'profile' && mockDb.portfolio !== null
      ? applyProfilePreset(result, mockDb.portfolio.filters)
      : result;
  const maxAgeDays = filter.maxAgeDays;
  if (maxAgeDays !== undefined) {
    scoped = scoped.filter((job) => ageInDays(job.postedAt) <= maxAgeDays);
  }
  return scoped;
}

function filterJobs(filter: JobFilter): Job[] {
  const result = filterJobsByParams([...mockDb.jobs], filter);
  return filterJobsByPresetAndAge(result, filter).toSorted(
    (a, b) =>
      new Date(b.postedAt ?? 0).getTime() - new Date(a.postedAt ?? 0).getTime(),
  );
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
    const limitParam = Number(params.get('limit'));
    const limit = Math.min(Math.max(limitParam ? limitParam : 50, 1), 200);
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
      .slice(0, limit);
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
