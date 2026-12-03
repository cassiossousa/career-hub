import { z } from 'zod';
import type {
  DuplicateGroup,
  DuplicateGroupList,
  TailoredResume,
  TailoringSuggestions,
} from '@/services/types/tailoring';
import { TAILORING_GUIDANCE } from '@/services/types/tailoring';
import { requirementMatchSchema } from './matchSchemas';
import { resumeDocumentSchema } from './resumeSchemas';

const tailoringGuidanceSchema = z.enum(TAILORING_GUIDANCE) satisfies z.ZodType<
  TailoringSuggestions['guidance'][number]
>;

export const tailoringSuggestionsResponseSchema = z.object({
  guidance: z.array(tailoringGuidanceSchema),
  missingTerms: z.array(z.string()),
  suggestedSkillTerms: z.array(z.string()),
  unmetRequirements: z.array(requirementMatchSchema),
}) satisfies z.ZodType<TailoringSuggestions>;

export const tailoredResumeResponseSchema = z.object({
  document: resumeDocumentSchema,
  guard: z.object({
    passed: z.boolean(),
    violations: z.array(z.string()),
  }),
  llmEnabled: z.boolean(),
  meta: z.record(z.string(), z.unknown()),
  suggestions: tailoringSuggestionsResponseSchema,
}) satisfies z.ZodType<TailoredResume>;

const duplicateGroupSchema = z.object({
  canonicalKey: z.string(),
  jobIds: z.array(z.number()),
}) satisfies z.ZodType<DuplicateGroup>;

export const duplicateGroupsResponseSchema = z.object({
  groups: z.array(duplicateGroupSchema),
}) satisfies z.ZodType<DuplicateGroupList>;
