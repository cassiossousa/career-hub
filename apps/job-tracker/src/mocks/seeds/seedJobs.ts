import type { Job } from '../../services/types/job';
import { seedJobsAggregated } from './jobsAggregated';
import { seedJobsCore } from './jobsCore';
import { seedJobsEdgeCases } from './jobsEdgeCases';

export const seedJobs: Job[] = [
  ...seedJobsCore,
  ...seedJobsAggregated,
  ...seedJobsEdgeCases,
];
