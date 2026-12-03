import { z } from 'zod';
import type {
  IngestionRun,
  IngestionRunListPage,
  IngestionRunStatus,
} from '@/services/types/ingestion';
import { INGESTION_RUN_STATUSES } from '@/services/types/ingestion';
import { jobSourceSchema } from './jobSchemas';

const ingestionRunStatusSchema = z.enum(
  INGESTION_RUN_STATUSES,
) satisfies z.ZodType<IngestionRunStatus>;

const ingestionRunSchema = z.object({
  id: z.number(),
  startedAt: z.string(),
  finishedAt: z.string(),
  createdAt: z.string(),
  source: jobSourceSchema,
  status: ingestionRunStatusSchema,
  fetched: z.number(),
  inserted: z.number(),
  updated: z.number(),
  failed: z.number(),
  error: z.string().nullable(),
}) satisfies z.ZodType<IngestionRun>;

export const ingestionRunListResponseSchema = z.object({
  runs: z.array(ingestionRunSchema),
  total: z.number(),
}) satisfies z.ZodType<IngestionRunListPage>;
