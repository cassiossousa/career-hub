import type { Job } from '../../services/types/job';
import { seedJobsBatch1 } from './jobsBatch1';
import { seedJobsBatch2 } from './jobsBatch2';
import { seedJobsBatch3 } from './jobsBatch3';

export const seedJobs: Job[] = [
  ...seedJobsBatch1,
  ...seedJobsBatch2,
  ...seedJobsBatch3,
];
