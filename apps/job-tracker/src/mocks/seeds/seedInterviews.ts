import type { Interview } from '../../services/types/interview';
import { daysAgo } from './seedShared';

interface InterviewExtras {
  durationMinutes?: number;
  roundLabel?: string;
  location?: string;
  notes?: string;
}

function interviewSeed(
  id: number,
  applicationId: number,
  mode: Interview['mode'],
  outcome: Interview['outcome'],
  scheduledDays: number,
  createdDays: number,
  updatedDays: number,
  extras: InterviewExtras = {},
): Interview {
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
  interviewSeed(1, 1, 'video', 'completed', 1, 3, 1, {
    durationMinutes: 45,
    roundLabel: 'Screening',
    notes: 'Went well - they asked about design systems.',
  }),
  interviewSeed(2, 5, 'phone', 'completed', 3, 5, 3, {
    durationMinutes: 30,
    roundLabel: 'Recruiter screen',
  }),
  interviewSeed(3, 5, 'onsite', 'pending', -3, 2, 1, {
    durationMinutes: 240,
    roundLabel: 'Final round',
    location: 'Meridian Pay HQ - São Paulo',
    notes: 'Prepare Kubernetes deep dive.',
  }),
  interviewSeed(4, 9, 'video', 'completed', 6, 8, 6, {
    durationMinutes: 60,
    roundLabel: 'Technical',
  }),
];
