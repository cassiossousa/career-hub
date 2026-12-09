import { Stack, TextField } from '@mui/material';
import { useState } from 'react';
import { EnumSelectField } from '../../components/EnumSelectField/EnumSelectField';
import { useTranslation } from '../../i18n/Provider';
import type { useCreateInterview } from '../../services/api/interviews';
import type { InterviewCreate } from '../../services/types/interview';
import {
  INTERVIEW_MODES,
  INTERVIEW_OUTCOMES,
  type InterviewMode,
  type InterviewOutcome,
} from '../../services/types/interview';
import { FieldRow, MutationFormActions } from './HubUi';
import type { InterviewCreateInput } from './interviewFormDraft';
import { NotesTextField } from './NotesTextField';

type CreateInterviewMutation = ReturnType<typeof useCreateInterview>;

function interviewCreatePayload(input: InterviewCreateInput): InterviewCreate {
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
type InterviewsMessages = ReturnType<
  typeof useTranslation
>['messages']['applicationHub']['interviews'];

interface InterviewFormProps {
  createMutation: CreateInterviewMutation;
  onDone: () => void;
}

interface InterviewFields {
  scheduledAt: string;
  setScheduledAt: (value: string) => void;
  duration: string;
  setDuration: (value: string) => void;
  mode: InterviewMode;
  setMode: (value: InterviewMode) => void;
  outcome: InterviewOutcome;
  setOutcome: (value: InterviewOutcome) => void;
  roundLabel: string;
  setRoundLabel: (value: string) => void;
  location: string;
  setLocation: (value: string) => void;
  notes: string;
  setNotes: (value: string) => void;
}

interface InterviewFormState extends InterviewFields {
  valid: boolean;
  submit: () => void;
}

function useInterviewFields(): InterviewFields {
  const [scheduledAt, setScheduledAt] = useState('');
  const [mode, setMode] = useState<InterviewMode>('video');
  const [outcome, setOutcome] = useState<InterviewOutcome>('pending');
  const [roundLabel, setRoundLabel] = useState('');
  const [location, setLocation] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  return {
    scheduledAt,
    setScheduledAt,
    duration,
    setDuration,
    mode,
    setMode,
    outcome,
    setOutcome,
    roundLabel,
    setRoundLabel,
    location,
    setLocation,
    notes,
    setNotes,
  };
}

function useInterviewForm(
  createMutation: CreateInterviewMutation,
  onDone: () => void,
): InterviewFormState {
  const fields = useInterviewFields();
  const durationMs =
    fields.duration === '' ? null : Number.parseInt(fields.duration, 10);
  const valid =
    fields.scheduledAt !== '' &&
    (durationMs === null || (Number.isInteger(durationMs) && durationMs > 0));

  const submit = () => {
    if (!valid) return;
    createMutation.mutate(
      interviewCreatePayload({
        scheduledAt: fields.scheduledAt,
        mode: fields.mode,
        outcome: fields.outcome,
        durationMs,
        roundLabel: fields.roundLabel,
        location: fields.location,
        notes: fields.notes,
      }),
      { onSuccess: onDone },
    );
  };

  return { ...fields, valid, submit };
}

interface FieldSectionProps {
  form: InterviewFormState;
  t: InterviewsMessages;
}

function ModeOutcomeFields({ form, t }: FieldSectionProps) {
  return (
    <FieldRow>
      <EnumSelectField
        label={t.mode}
        value={form.mode}
        options={INTERVIEW_MODES}
        optionLabel={(option) => t.modes[option]}
        onChange={form.setMode}
        data-agent-id="enum-select-field-mode"
      />
      <EnumSelectField
        label={t.outcome}
        value={form.outcome}
        options={INTERVIEW_OUTCOMES}
        optionLabel={(option) => t.outcomes[option]}
        onChange={form.setOutcome}
        data-agent-id="enum-select-field-outcome"
      />
    </FieldRow>
  );
}

function ScheduleFields({ form, t }: FieldSectionProps) {
  return (
    <>
      <FieldRow>
        <TextField
          size="small"
          type="datetime-local"
          label={t.scheduledAt}
          value={form.scheduledAt}
          onChange={(e) => {
            form.setScheduledAt(e.target.value);
          }}
          slotProps={{ inputLabel: { shrink: true } }}
          sx={{ flex: 1 }}
          data-agent-id="text-field-scheduled-at"
        />
        <TextField
          size="small"
          type="number"
          label={`${t.duration} (${t.minutes})`}
          value={form.duration}
          onChange={(e) => {
            form.setDuration(e.target.value);
          }}
          sx={{ width: 160 }}
          data-agent-id="text-field"
        />
      </FieldRow>
      <ModeOutcomeFields form={form} t={t} />
    </>
  );
}

function DetailFields({ form, t }: FieldSectionProps) {
  return (
    <>
      <FieldRow>
        <TextField
          size="small"
          label={t.roundLabel}
          value={form.roundLabel}
          onChange={(e) => {
            form.setRoundLabel(e.target.value);
          }}
          sx={{ flex: 1 }}
          data-agent-id="text-field-round-label"
        />
        <TextField
          size="small"
          label={t.location}
          value={form.location}
          onChange={(e) => {
            form.setLocation(e.target.value);
          }}
          sx={{ flex: 1 }}
          data-agent-id="text-field-location"
        />
      </FieldRow>
      <NotesTextField
        label={t.notes}
        value={form.notes}
        onChange={form.setNotes}
        data-agent-id="notes-text-field-notes"
      />
    </>
  );
}

export function InterviewForm({ createMutation, onDone }: InterviewFormProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.interviews;
  const form = useInterviewForm(createMutation, onDone);

  return (
    <Stack spacing={1.5} sx={{ maxWidth: 720 }}>
      <ScheduleFields form={form} t={t} />
      <DetailFields form={form} t={t} />
      <MutationFormActions
        mutation={createMutation}
        submitLabel={t.add}
        disabled={!form.valid}
        onSubmit={form.submit}
        onCancel={onDone}
        data-agent-id="mutation-form-actions"
      />
    </Stack>
  );
}
