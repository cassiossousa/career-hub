import type { IngestionRun } from '../../services/types/ingestion';
import { daysAgo } from './seedShared';

interface RunSpec {
  fetched: number;
  inserted: number;
  updated: number;
  failed?: number;
  error?: string;
  status?: IngestionRun['status'];
  daysAgo?: number;
}

function runSeed(
  id: number,
  source: IngestionRun['source'],
  spec: RunSpec,
): IngestionRun {
  const at = daysAgo(spec.daysAgo ?? 0);
  return {
    id,
    startedAt: at,
    finishedAt: at,
    createdAt: at,
    source,
    status: spec.status ?? (spec.error === undefined ? 'succeeded' : 'failed'),
    fetched: spec.fetched,
    inserted: spec.inserted,
    updated: spec.updated,
    failed: spec.failed ?? 0,
    error: spec.error ?? null,
  };
}

export const seedIngestionRuns: IngestionRun[] = [
  runSeed(1, 'remote', { fetched: 128, inserted: 12, updated: 116 }),
  runSeed(2, 'solides', { fetched: 935, inserted: 0, updated: 935 }),
  runSeed(3, 'empregos_com_br', {
    fetched: 1000,
    inserted: 100,
    updated: 890,
    failed: 10,
    status: 'partial',
    error: '10 items failed validation',
  }),
  runSeed(4, 'gupy', {
    fetched: 0,
    inserted: 0,
    updated: 0,
    error: 'gupy: per-company career pages; needs a configured company list',
  }),
  runSeed(5, 'casa_do_trabalhador', {
    fetched: 9,
    inserted: 9,
    updated: 0,
    daysAgo: 1,
  }),
];
