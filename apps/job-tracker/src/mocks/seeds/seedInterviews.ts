import type { Interview } from '../../services/types/interview';
import { daysAgo } from './seedShared';

interface InterviewExtras {
  durationMinutes?: number;
  roundLabel?: string;
  location?: string;
  notes?: string;
}

interface InterviewSeedInput {
  id: number;
  applicationId: number;
  mode: Interview['mode'];
  outcome: Interview['outcome'];
  scheduledDays: number;
  createdDays: number;
  updatedDays: number;
  extras?: InterviewExtras;
}

function interviewSeed(input: InterviewSeedInput): Interview {
  const {
    id,
    applicationId,
    mode,
    outcome,
    scheduledDays,
    createdDays,
    updatedDays,
    extras = {},
  } = input;
  return {
    id,
    applicationId,
    mode,
    outcome,
    scheduledAt: daysAgo(scheduledDays),
    durationMinutes: extras.durationMinutes ?? null,
    roundLabel: extras.roundLabel ?? null,
    location: extras.location ?? null,
    notes: extras.notes ?? null,
    createdAt: daysAgo(createdDays),
    updatedAt: daysAgo(updatedDays),
  };
}

export const seedInterviews: Interview[] = [
  interviewSeed({
    id: 1,
    applicationId: 1,
    mode: 'video',
    outcome: 'completed',
    scheduledDays: 1,
    createdDays: 3,
    updatedDays: 1,
    extras: {
      durationMinutes: 45,
      roundLabel: 'Screening',
      notes: 'Went well - they asked about design systems.',
    },
  }),
  interviewSeed({
    id: 2,
    applicationId: 5,
    mode: 'phone',
    outcome: 'completed',
    scheduledDays: 3,
    createdDays: 5,
    updatedDays: 3,
    extras: { durationMinutes: 30, roundLabel: 'Recruiter screen' },
  }),
  interviewSeed({
    id: 3,
    applicationId: 5,
    mode: 'onsite',
    outcome: 'pending',
    scheduledDays: -3,
    createdDays: 2,
    updatedDays: 1,
    extras: {
      durationMinutes: 240,
      roundLabel: 'Final round',
      location: 'Meridian Pay HQ - São Paulo',
      notes: 'Prepare Kubernetes deep dive.',
    },
  }),
  interviewSeed({
    id: 4,
    applicationId: 9,
    mode: 'video',
    outcome: 'completed',
    scheduledDays: 6,
    createdDays: 8,
    updatedDays: 6,
    extras: { durationMinutes: 60, roundLabel: 'Technical' },
  }),
];
