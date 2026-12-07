import type { Schemas, Wire } from './contract';

export const SALARY_CONFIDENCE_TIERS = [
  'high',
  'medium',
  'low',
  'none',
] as const;

export type SalaryConfidenceTier = (typeof SALARY_CONFIDENCE_TIERS)[number];

export type SalarySampleSource = Wire<Schemas['SalarySampleSourceSchema']>;

export type SalaryBenchmarkStats = Wire<Schemas['SalaryBenchmarkStatsSchema']>;

// The contract types confidenceTier as a plain string; the UI narrows it to
// the known tiers (the zod schema validates the same union).
export type SalaryBenchmark = Omit<
  Wire<Schemas['SalaryBenchmarkResponse']>,
  'confidenceTier'
> & { confidenceTier: SalaryConfidenceTier };
