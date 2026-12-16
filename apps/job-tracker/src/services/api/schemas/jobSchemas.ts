import { z } from 'zod';
import type {
  Job,
  JobArea,
  JobFilterResult,
  JobLevel,
  JobListPage,
  JobNote,
  JobNoteList,
  JobSource,
  JobStats,
  Requirement,
  RequirementClassification,
} from '@/services/types/job';
import {
  JOB_AREAS,
  JOB_FILTER_RESULTS,
  JOB_LEVELS,
  JOB_SOURCES,
  REQUIREMENT_CLASSIFICATIONS,
  SALARY_PERIODS,
} from '@/services/types/job';
import { applicationStatusSchema } from './applicationSchemas';

export const jobSourceSchema = z.enum(
  JOB_SOURCES,
) satisfies z.ZodType<JobSource>;

export const jobLevelSchema = z.enum(JOB_LEVELS) satisfies z.ZodType<JobLevel>;

export const jobAreaSchema = z.enum(JOB_AREAS) satisfies z.ZodType<JobArea>;

const jobFilterResultSchema = z.enum(
  JOB_FILTER_RESULTS,
) satisfies z.ZodType<JobFilterResult>;

export const salaryPeriodSchema = z.enum(SALARY_PERIODS);

const requirementClassificationSchema = z.enum(
  REQUIREMENT_CLASSIFICATIONS,
) satisfies z.ZodType<RequirementClassification>;

const requirementSchema = z.object({
  text: z.string(),
  classification: requirementClassificationSchema,
  weight: z.number().optional(),
}) satisfies z.ZodType<Requirement>;

const jobSchema = z.object({
  id: z.number(),
  source: jobSourceSchema,
  externalId: z.string().nullable(),
  url: z.string(),
  title: z.string(),
  company: z.string(),
  location: z.string(),
  area: jobAreaSchema,
  level: jobLevelSchema,
  contractType: z.string().nullable(),
  description: z.string(),
  remote: z.boolean(),
  salaryMin: z.number().nullable(),
  salaryMax: z.number().nullable(),
  currency: z.string(),
  salaryPeriod: salaryPeriodSchema,
  postedAt: z.string().nullable(),
  lastSeenAt: z.string().nullable(),
  closedAt: z.string().nullable(),
  requirements: z.array(requirementSchema),
  tags: z.array(z.string()),
  filterResult: jobFilterResultSchema,
  createdAt: z.string(),
  applicationId: z.number().nullable(),
  applicationStatus: applicationStatusSchema.nullable(),
  isFavorite: z.boolean().optional(),
  discardedAt: z.string().nullable().optional(),
}) satisfies z.ZodType<Job>;

const jobStatsSchema = z.object({
  total: z.number(),
  bySource: z.record(z.string(), z.number()),
  byLevel: z.record(z.string(), z.number()),
  byArea: z.record(z.string(), z.number()),
  filtered: z.record(z.string(), z.number()),
  applicationsByStatus: z.record(z.string(), z.number()),
  jobsByAge: z.record(z.string(), z.number()),
}) satisfies z.ZodType<JobStats>;

export const jobsResponseSchema = z.object({
  jobs: z.array(jobSchema),
  total: z.number(),
}) satisfies z.ZodType<JobListPage>;

export const jobResponseSchema = jobSchema;

export const jobStatsResponseSchema = jobStatsSchema;

const jobNoteSchema = z.object({
  id: z.number(),
  jobId: z.number(),
  body: z.string(),
  createdAt: z.string(),
}) satisfies z.ZodType<JobNote>;

export const jobNoteResponseSchema = jobNoteSchema;

export const jobNotesResponseSchema = z.object({
  notes: z.array(jobNoteSchema),
}) satisfies z.ZodType<JobNoteList>;
