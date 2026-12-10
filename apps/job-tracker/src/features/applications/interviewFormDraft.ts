import type {
  InterviewMode,
  InterviewOutcome,
} from '../../services/types/interview';

export interface InterviewCreateInput {
  scheduledAt: string;
  mode: InterviewMode;
  outcome: InterviewOutcome;
  durationMs: number | null;
  roundLabel: string;
  location: string;
  notes: string;
}
