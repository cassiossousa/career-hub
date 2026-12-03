import { z } from 'zod';
import type {
  FactCategory,
  FactSensitivity,
  ProfileFact,
  ProfileFactListPage,
} from '@/services/types/facts';
import { FACT_CATEGORIES, FACT_SENSITIVITIES } from '@/services/types/facts';

const factCategorySchema = z.enum(
  FACT_CATEGORIES,
) satisfies z.ZodType<FactCategory>;

const factSensitivitySchema = z.enum(
  FACT_SENSITIVITIES,
) satisfies z.ZodType<FactSensitivity>;

const factSchema = z.object({
  key: z.string(),
  category: factCategorySchema,
  value: z.string(),
  sensitivity: factSensitivitySchema,
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<ProfileFact>;

export const profileFactsResponseSchema = z.object({
  facts: z.array(factSchema),
  total: z.number(),
}) satisfies z.ZodType<ProfileFactListPage>;

export const profileFactResponseSchema = factSchema;
