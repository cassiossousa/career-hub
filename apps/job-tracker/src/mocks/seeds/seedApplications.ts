import type { Application } from '../../services/types/application';
import { dateDaysAgo, daysAgo } from './seedShared';

interface AppSpec {
  appliedDays?: number;
  changedDays?: number;
  notes?: string;
  followUpInDays?: number;
}

function appSeed(
  id: number,
  jobId: number,
  status: Application['status'],
  createdDays: number,
  spec: AppSpec = {},
): Application {
  return {
    id,
    jobId,
    portfolioId: 1,
    status,
    notes: spec.notes ?? null,
    appliedAt:
      spec.appliedDays === undefined ? null : dateDaysAgo(spec.appliedDays),
    statusChangedAt: daysAgo(spec.changedDays ?? createdDays),
    createdAt: daysAgo(createdDays),
    followUpAt:
      spec.followUpInDays === undefined
        ? null
        : new Date(Date.now() + spec.followUpInDays * 86400000).toISOString(),
    tags: [],
  };
}

export const seedApplications: Application[] = [
  appSeed(1, 1, 'applied', 2, {
    appliedDays: 2,
    notes: 'Strong React match, tailor resume before interview.',
  }),
  appSeed(2, 2, 'screening', 5, { appliedDays: 5, changedDays: 1 }),
  appSeed(3, 3, 'saved', 3, {
    notes: 'Junior role - evaluate whether to apply.',
  }),
  appSeed(4, 6, 'applied', 4, { appliedDays: 4 }),
  appSeed(5, 11, 'interview', 9, {
    appliedDays: 9,
    changedDays: 2,
    notes: 'Final round scheduled - prepare Kubernetes deep dive.',
    followUpInDays: 2,
  }),
  appSeed(6, 12, 'applied', 1, { appliedDays: 1 }),
  appSeed(7, 5, 'rejected', 12, {
    appliedDays: 12,
    changedDays: 6,
    notes: 'Rejected after screening - asked to revisit in 6 months.',
  }),
  appSeed(8, 15, 'withdrawn', 20, {
    appliedDays: 20,
    changedDays: 10,
    notes: 'Withdrew - role pivoted away from Python.',
  }),
  appSeed(9, 20, 'offer', 15, {
    appliedDays: 15,
    changedDays: 1,
    notes: 'Offer received - negotiate remote days.',
  }),
  appSeed(10, 19, 'saved', 2),
  appSeed(11, 19, 'saved', 0, {
    notes: 'Sólides listing - fill via the Almost Apply extension.',
  }),
];
