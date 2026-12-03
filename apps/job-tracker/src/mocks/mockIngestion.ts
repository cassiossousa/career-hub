import { HttpResponse, http } from 'msw';
import type {
  IngestionRun,
  IngestionRunTrigger,
} from '../services/types/ingestion';
import type { Job } from '../services/types/job';
import { pageOf } from './mockShared';
import { mockDb } from './mockState';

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
    id: mockDb.nextIngestionRunId++,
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

export const ingestionHandlers = [
  http.get('/api/ingestion/runs', ({ request }) => {
    const { items, total } = pageOf(
      mockDb.ingestionRuns.toSorted((a, b) => b.id - a.id),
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
    mockDb.ingestionRuns = [...created, ...mockDb.ingestionRuns];
    return HttpResponse.json(
      { runs: created, total: created.length },
      { status: 201 },
    );
  }),
];
