import { z } from 'zod';
import type {
  Application,
  ApplicationEvent,
  ApplicationEventKind,
  ApplicationEventListPage,
  ApplicationListPage,
  ApplicationStatus,
} from '@/services/types/application';
import {
  APPLICATION_EVENT_KINDS,
  APPLICATION_STATUS_ORDER,
} from '@/services/types/application';

export const applicationStatusSchema = z.enum(
  APPLICATION_STATUS_ORDER,
) satisfies z.ZodType<ApplicationStatus>;

const applicationEventKindSchema = z.enum(
  APPLICATION_EVENT_KINDS,
) satisfies z.ZodType<ApplicationEventKind>;

const applicationEventSchema = z.object({
  id: z.number(),
  kind: applicationEventKindSchema,
  payload: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
}) satisfies z.ZodType<ApplicationEvent>;

const applicationSchema = z.object({
  id: z.number(),
  jobId: z.number(),
  portfolioId: z.number(),
  status: applicationStatusSchema,
  notes: z.string().nullable(),
  appliedAt: z.string().nullable(),
  followUpAt: z.string().nullable(),
  tags: z.array(z.string()),
  statusChangedAt: z.string(),
  createdAt: z.string(),
}) satisfies z.ZodType<Application>;

export const applicationsResponseSchema = z.object({
  applications: z.array(applicationSchema),
  total: z.number(),
}) satisfies z.ZodType<ApplicationListPage>;

export const applicationResponseSchema = applicationSchema;

export const applicationEventsResponseSchema = z.object({
  events: z.array(applicationEventSchema),
  total: z.number(),
}) satisfies z.ZodType<ApplicationEventListPage>;
