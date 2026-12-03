import { z } from 'zod';
import type { CoverLetter } from '@/services/types/coverLetter';

const coverLetterSchema = z.object({
  id: z.number(),
  applicationId: z.number(),
  locale: z.string(),
  subject: z.string().nullable(),
  bodyText: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<CoverLetter>;

export const coverLetterResponseSchema = coverLetterSchema;
