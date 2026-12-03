import { z } from 'zod';
import type {
  Skill,
  SkillGroupDefinition,
  SkillGroupLabels,
  SkillGroupLabelsList,
  SkillGroupList,
  SkillListPage,
} from '@/services/types/skills';

const skillLabelsSchema = z.record(z.string(), z.string());

const skillSchema = z.object({
  id: z.number(),
  name: z.string(),
  group: z.string(),
  labels: skillLabelsSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<Skill>;

export const skillsResponseSchema = z.object({
  skills: z.array(skillSchema),
  total: z.number(),
}) satisfies z.ZodType<SkillListPage>;

export const skillResponseSchema = skillSchema;

const skillGroupLabelsSchema = z.object({
  group: z.string(),
  labels: skillLabelsSchema,
}) satisfies z.ZodType<SkillGroupLabels>;

export const skillGroupLabelsListSchema = z.object({
  groups: z.array(skillGroupLabelsSchema),
}) satisfies z.ZodType<SkillGroupLabelsList>;

export const skillGroupLabelsResponseSchema = skillGroupLabelsSchema;

const skillGroupEntrySchema = z.object({
  name: z.string(),
  position: z.number(),
  skillCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<SkillGroupDefinition>;

export const skillGroupListResponseSchema = z.object({
  groups: z.array(skillGroupEntrySchema),
}) satisfies z.ZodType<SkillGroupList>;

export const skillGroupResponseSchema = skillGroupEntrySchema;
