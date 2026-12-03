import { z } from 'zod';
import type {
  MatchAlgorithm,
  MatchBaseline,
  MatchResult,
  RequirementMatch,
} from '@/services/types/match';
import { MATCH_ALGORITHMS, MATCH_BASELINE_KINDS } from '@/services/types/match';
import type {
  MatchRankResponse,
  RankedMatch,
} from '@/services/types/tailoring';

const matchAlgorithmSchema = z.enum(
  MATCH_ALGORITHMS,
) satisfies z.ZodType<MatchAlgorithm>;

const matchBaselineSchema = z.object({
  kind: z.enum(MATCH_BASELINE_KINDS),
  locale: z.string().nullable(),
  applicationId: z.number().nullable(),
}) satisfies z.ZodType<MatchBaseline>;

export const requirementMatchSchema = z.object({
  text: z.string(),
  weight: z.number(),
  matched: z.boolean(),
  score: z.number(),
}) satisfies z.ZodType<RequirementMatch>;

const matchResultSchema = z.object({
  score: z.number(),
  algorithm: matchAlgorithmSchema,
  baseline: matchBaselineSchema,
  components: z.record(z.string(), z.number()),
  matchedTerms: z.array(z.string()),
  missingTerms: z.array(z.string()),
  requirements: z.array(requirementMatchSchema),
}) satisfies z.ZodType<MatchResult>;

export const matchResponseSchema = matchResultSchema;

const rankedMatchSchema = z.object({
  jobId: z.number(),
  result: matchResultSchema,
}) satisfies z.ZodType<RankedMatch>;

export const matchRankResponseSchema = z.object({
  results: z.array(rankedMatchSchema),
}) satisfies z.ZodType<MatchRankResponse>;
