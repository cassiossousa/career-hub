import type {
  InterviewCreate,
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

export function interviewCreatePayload(
  input: InterviewCreateInput,
): InterviewCreate {
  const data: InterviewCreate = {
    scheduledAt: new Date(input.scheduledAt).toISOString(),
    mode: input.mode,
    outcome: input.outcome,
  };
  if (input.durationMs !== null) data.durationMinutes = input.durationMs;
  if (input.roundLabel.trim() !== '') data.roundLabel = input.roundLabel.trim();
  if (input.location.trim() !== '') data.location = input.location.trim();
  if (input.notes.trim() !== '') data.notes = input.notes.trim();
  return data;
}
