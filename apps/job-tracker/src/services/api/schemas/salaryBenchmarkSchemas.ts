import { z } from 'zod';
import type {
  SalaryBenchmark,
  SalaryBenchmarkStats,
  SalaryConfidenceTier,
  SalarySampleSource,
} from '@/services/types/salaryBenchmark';
import { SALARY_CONFIDENCE_TIERS } from '@/services/types/salaryBenchmark';
import {
  jobAreaSchema,
  jobLevelSchema,
  jobSourceSchema,
  salaryPeriodSchema,
} from './jobSchemas';

const salaryConfidenceTierSchema = z.enum(
  SALARY_CONFIDENCE_TIERS,
) satisfies z.ZodType<SalaryConfidenceTier>;

export const salarySampleSourceSchema = z.object({
  source: jobSourceSchema,
  count: z.number(),
}) satisfies z.ZodType<SalarySampleSource>;

export const salaryBenchmarkStatsSchema = z.object({
  sampleSize: z.number(),
  currency: z.string(),
  period: salaryPeriodSchema,
  p25Min: z.number(),
  p50Mid: z.number(),
  p75Max: z.number(),
  observedMin: z.number(),
  observedMax: z.number(),
  meanMid: z.number(),
  sources: z.array(salarySampleSourceSchema),
  newestPostedAt: z.string().nullable(),
  oldestPostedAt: z.string().nullable(),
}) satisfies z.ZodType<SalaryBenchmarkStats>;

export const salaryBenchmarkResponseSchema = z.object({
  jobId: z.number().nullable(),
  jobTitle: z.string(),
  jobCompany: z.string(),
  jobArea: jobAreaSchema,
  jobLevel: jobLevelSchema,
  jobLocation: z.string(),
  jobRemote: z.boolean(),
  jobCurrency: z.string().nullable(),
  jobSalaryMin: z.number().nullable(),
  jobSalaryMax: z.number().nullable(),
  jobSalaryPeriod: salaryPeriodSchema,
  suggestedMin: z.number().nullable(),
  suggestedMax: z.number().nullable(),
  suggestedMid: z.number().nullable(),
  suggestedCurrency: z.string(),
  suggestedPeriod: salaryPeriodSchema,
  confidenceTier: salaryConfidenceTierSchema,
  rationale: z.string(),
  stats: salaryBenchmarkStatsSchema.nullable(),
  generatedAt: z.string(),
}) satisfies z.ZodType<SalaryBenchmark>;
