import type { Application } from '../../services/types/application';
import { dateDaysAgo, daysAgo } from './seedShared';

interface AppSpec {
  appliedDays?: number;
  changedDays?: number;
  notes?: string;
  followUpInDays?: number;
}

interface AppSeedInput {
  id: number;
  jobId: number;
  status: Application['status'];
  createdDays: number;
  spec?: AppSpec;
}

function appSeed(input: AppSeedInput): Application {
  const { id, jobId, status, createdDays, spec = {} } = input;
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
  appSeed({
    id: 1,
    jobId: 1,
    status: 'applied',
    createdDays: 2,
    spec: {
      appliedDays: 2,
      notes: 'Strong React match, tailor resume before interview.',
    },
  }),
  appSeed({
    id: 2,
    jobId: 2,
    status: 'screening',
    createdDays: 5,
    spec: { appliedDays: 5, changedDays: 1 },
  }),
  appSeed({
    id: 3,
    jobId: 3,
    status: 'saved',
    createdDays: 3,
    spec: { notes: 'Junior role - evaluate whether to apply.' },
  }),
  appSeed({
    id: 4,
    jobId: 6,
    status: 'applied',
    createdDays: 4,
    spec: { appliedDays: 4 },
  }),
  appSeed({
    id: 5,
    jobId: 11,
    status: 'interview',
    createdDays: 9,
    spec: {
      appliedDays: 9,
      changedDays: 2,
      notes: 'Final round scheduled - prepare Kubernetes deep dive.',
      followUpInDays: 2,
    },
  }),
  appSeed({
    id: 6,
    jobId: 12,
    status: 'applied',
    createdDays: 1,
    spec: { appliedDays: 1 },
  }),
  appSeed({
    id: 7,
    jobId: 5,
    status: 'rejected',
    createdDays: 12,
    spec: {
      appliedDays: 12,
      changedDays: 6,
      notes: 'Rejected after screening - asked to revisit in 6 months.',
    },
  }),
  appSeed({
    id: 8,
    jobId: 15,
    status: 'withdrawn',
    createdDays: 20,
    spec: {
      appliedDays: 20,
      changedDays: 10,
      notes: 'Withdrew - role pivoted away from Python.',
    },
  }),
  appSeed({
    id: 9,
    jobId: 20,
    status: 'offer',
    createdDays: 15,
    spec: {
      appliedDays: 15,
      changedDays: 1,
      notes: 'Offer received - negotiate remote days.',
    },
  }),
  appSeed({ id: 10, jobId: 19, status: 'saved', createdDays: 2 }),
  appSeed({
    id: 11,
    jobId: 19,
    status: 'saved',
    createdDays: 0,
    spec: { notes: 'Sólides listing - fill via the Almost Apply extension.' },
  }),
];
