import { z } from 'zod';
import type {
  ExperienceBullet,
  ExperienceEntry,
  LanguageName,
  Portfolio,
  PortfolioBasics,
  PortfolioContent,
  PortfolioFilters,
  PortfolioLanguage,
  PortfolioLanguageLabels,
  PortfolioLink,
  ProjectEntry,
  SkillGroup,
} from '@/services/types/portfolio';
import { LANGUAGE_NAMES, LINK_KINDS } from '@/services/types/portfolio';
import type {
  CertificationEntry,
  EducationEntry,
  LanguageEntry,
} from '@/services/types/resume';
import { jobAreaSchema, jobLevelSchema } from './jobSchemas';

const portfolioLinkKindSchema = z.enum(LINK_KINDS);

const portfolioLinkSchema = z.object({
  kind: portfolioLinkKindSchema,
  url: z.string(),
  label: z.string().nullish(),
}) satisfies z.ZodType<PortfolioLink>;

export const portfolioBasicsSchema = z.object({
  fullName: z.string(),
  headline: z.string().nullish(),
  subtitle: z.string().nullish(),
  location: z.string().nullish(),
  links: z.array(portfolioLinkSchema).optional(),
}) satisfies z.ZodType<PortfolioBasics>;

const experienceBulletSchema = z.object({
  text: z.string(),
  skills: z.array(z.string()).optional(),
}) satisfies z.ZodType<ExperienceBullet>;

export const experienceEntrySchema = z.object({
  company: z.string(),
  role: z.string(),
  location: z.string().nullish(),
  start: z.string(),
  end: z.string().nullish(),
  present: z.boolean().nullish(),
  bullets: z.array(experienceBulletSchema).optional(),
}) satisfies z.ZodType<ExperienceEntry>;

export const skillGroupSchema = z.object({
  category: z.string(),
  items: z.array(z.string()).optional(),
}) satisfies z.ZodType<SkillGroup>;

export const projectEntrySchema = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  highlights: z.array(z.string()).optional(),
  repoUrl: z.string().nullish(),
  demoUrl: z.string().nullish(),
  featured: z.boolean().optional(),
  technologies: z.array(z.string()).optional(),
  topics: z.array(z.string()).optional(),
  category: z.string().nullish(),
  stars: z.number().nullish(),
}) satisfies z.ZodType<ProjectEntry>;

export const educationEntrySchema = z.object({
  institution: z.string(),
  degree: z.string(),
  fieldOfStudy: z.string().nullish(),
  start: z.string().nullish(),
  end: z.string().nullish(),
  details: z.string().nullish(),
}) satisfies z.ZodType<EducationEntry>;

export const certificationEntrySchema = z.object({
  name: z.string(),
  issuer: z.string().nullish(),
  url: z.string().nullish(),
  year: z.number().nullish(),
}) satisfies z.ZodType<CertificationEntry>;

export const languageEntrySchema = z.object({
  name: z.string(),
  proficiency: z.string().nullish(),
}) satisfies z.ZodType<LanguageEntry>;

const languageNameSchema = z.enum(
  LANGUAGE_NAMES,
) satisfies z.ZodType<LanguageName>;

const portfolioLanguageLabelsSchema = z.object({
  name: z.string().nullish(),
  proficiency: z.string().nullish(),
}) satisfies z.ZodType<PortfolioLanguageLabels>;

const portfolioLanguageSchema = z.object({
  language: languageNameSchema,
  proficiency: z.string().min(1).max(100),
  labels: z.record(z.string(), portfolioLanguageLabelsSchema).optional(),
}) satisfies z.ZodType<PortfolioLanguage>;

const portfolioContentSchema = z.object({
  basics: portfolioBasicsSchema,
  summary: z.string().optional(),
  summarySkills: z.array(z.string()).optional(),
  experience: z.array(experienceEntrySchema).optional(),
  skillGroups: z.array(skillGroupSchema).optional(),
  projects: z.array(projectEntrySchema).optional(),
  languages: z.array(portfolioLanguageSchema).optional(),
}) satisfies z.ZodType<PortfolioContent>;

const portfolioFiltersSchema = z.object({
  levels: z.array(jobLevelSchema).optional(),
  areas: z.array(jobAreaSchema).optional(),
  locations: z.array(z.string()).optional(),
  remoteOnly: z.boolean().optional(),
}) satisfies z.ZodType<PortfolioFilters>;

const portfolioSchema = z.object({
  id: z.number(),
  filters: portfolioFiltersSchema,
  documents: z.record(z.string(), portfolioContentSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<Portfolio>;

export const portfolioResponseSchema = portfolioSchema;
