import { z } from 'zod';
import type {
  Interview,
  InterviewListPage,
  InterviewMode,
  InterviewOutcome,
} from '@/services/types/interview';
import {
  INTERVIEW_MODES,
  INTERVIEW_OUTCOMES,
} from '@/services/types/interview';

const interviewModeSchema = z.enum(
  INTERVIEW_MODES,
) satisfies z.ZodType<InterviewMode>;

const interviewOutcomeSchema = z.enum(
  INTERVIEW_OUTCOMES,
) satisfies z.ZodType<InterviewOutcome>;

const interviewSchema = z.object({
  id: z.number(),
  applicationId: z.number(),
  mode: interviewModeSchema,
  outcome: interviewOutcomeSchema,
  scheduledAt: z.string(),
  durationMinutes: z.number().nullable(),
  roundLabel: z.string().nullable(),
  location: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<Interview>;

export const interviewResponseSchema = interviewSchema;

export const interviewsResponseSchema = z.object({
  interviews: z.array(interviewSchema),
  total: z.number(),
}) satisfies z.ZodType<InterviewListPage>;
