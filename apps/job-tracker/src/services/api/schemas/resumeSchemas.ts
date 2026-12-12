import { z } from 'zod';
import type {
  Resume,
  ResumeDocument,
  ResumeListPage,
} from '@/services/types/resume';
import {
  certificationEntrySchema,
  educationEntrySchema,
  experienceEntrySchema,
  languageEntrySchema,
  portfolioBasicsSchema,
  projectEntrySchema,
  skillGroupSchema,
} from './portfolioSchemas';

export const resumeDocumentSchema = z.object({
  basics: portfolioBasicsSchema,
  certifications: z.array(certificationEntrySchema).optional(),
  education: z.array(educationEntrySchema).optional(),
  experience: z.array(experienceEntrySchema).optional(),
  languages: z.array(languageEntrySchema).optional(),
  locale: z.string(),
  projects: z.array(projectEntrySchema).optional(),
  schemaVersion: z.number().int().nonnegative().optional(),
  skillGroups: z.array(skillGroupSchema).optional(),
  summary: z.string(),
}) satisfies z.ZodType<ResumeDocument>;

const resumeSchema = z.object({
  id: z.number(),
  applicationId: z.number(),
  locale: z.string(),
  summary: z.string(),
  basics: portfolioBasicsSchema,
  experience: z.array(experienceEntrySchema).optional(),
  education: z.array(educationEntrySchema).optional(),
  certifications: z.array(certificationEntrySchema).optional(),
  languages: z.array(languageEntrySchema).optional(),
  projects: z.array(projectEntrySchema).optional(),
  schemaVersion: z.number().int().nonnegative().optional(),
  skillGroups: z.array(skillGroupSchema).optional(),
  submittedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<Resume>;

export const resumeResponseSchema = resumeSchema;

/** @internal Response envelope for the standalone resumes list endpoint; specs validate it directly. */
export const resumesResponseSchema = z.object({
  resumes: z.array(resumeSchema),
  total: z.number(),
}) satisfies z.ZodType<ResumeListPage>;
