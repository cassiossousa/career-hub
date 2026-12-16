import type { JobNote } from '../../services/types/job';
import { daysAgo } from './seedShared';

export const seedJobNotes: JobNote[] = [
  {
    id: 1,
    jobId: 1,
    body: 'Recruiter mentioned the team is expanding the design system work.',
    createdAt: daysAgo(2),
  },
];
