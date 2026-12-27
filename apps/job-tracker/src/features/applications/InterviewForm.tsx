import { Stack } from '@mui/material';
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
import {
  FieldRow,
  HubTextField,
  MutationFormActions,
  useDraftFields,
} from './HubUi';

type CreateInterviewMutation = ReturnType<typeof useCreateInterview>;

type InterviewsMessages = ReturnType<
  typeof useTranslation
>['messages']['applicationHub']['interviews'];

interface InterviewFormProps {
  createMutation: CreateInterviewMutation;
  onDone: () => void;
}

interface InterviewDraft {
  scheduledAt: string;
  mode: InterviewMode;
  outcome: InterviewOutcome;
  roundLabel: string;
  location: string;
  duration: string;
  notes: string;
}

const EMPTY_INTERVIEW_DRAFT: InterviewDraft = {
  scheduledAt: '',
  mode: 'video',
  outcome: 'pending',
  roundLabel: '',
  location: '',
  duration: '',
  notes: '',
};

type UpdateDraft = (patch: Partial<InterviewDraft>) => void;

interface InterviewFormState {
  draft: InterviewDraft;
  update: UpdateDraft;
  field: ReturnType<typeof useDraftFields<InterviewDraft>>['field'];
  valid: boolean;
  submit: () => void;
}

function useInterviewForm(
  createMutation: CreateInterviewMutation,
  onDone: () => void,
): InterviewFormState {
  const { draft, update, field } = useDraftFields(EMPTY_INTERVIEW_DRAFT);
  const durationMs =
    draft.duration === '' ? null : Number.parseInt(draft.duration, 10);
  const valid =
    draft.scheduledAt !== '' &&
    (durationMs === null || (Number.isInteger(durationMs) && durationMs > 0));

  const submit = () => {
    if (!valid) return;
    const data: InterviewCreate = {
      scheduledAt: new Date(draft.scheduledAt).toISOString(),
      mode: draft.mode,
      outcome: draft.outcome,
    };
    if (durationMs !== null) data.durationMinutes = durationMs;
    const roundLabel = draft.roundLabel.trim();
    if (roundLabel !== '') data.roundLabel = roundLabel;
    const location = draft.location.trim();
    if (location !== '') data.location = location;
    const notes = draft.notes.trim();
    if (notes !== '') data.notes = notes;
    createMutation.mutate(data, { onSuccess: onDone });
  };

  return { draft, update, field, valid, submit };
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
        value={form.draft.mode}
        options={INTERVIEW_MODES}
        optionLabel={(option) => t.modes[option]}
        onChange={form.field('mode')}
        data-agent-id="enum-select-field-mode"
      />
      <EnumSelectField
        label={t.outcome}
        value={form.draft.outcome}
        options={INTERVIEW_OUTCOMES}
        optionLabel={(option) => t.outcomes[option]}
        onChange={form.field('outcome')}
        data-agent-id="enum-select-field-outcome"
      />
    </FieldRow>
  );
}

function ScheduleFields({ form, t }: FieldSectionProps) {
  return (
    <>
      <FieldRow>
        <HubTextField
          type="datetime-local"
          label={t.scheduledAt}
          value={form.draft.scheduledAt}
          onChange={form.field('scheduledAt')}
          sx={{ flex: 1 }}
          slotProps={{ inputLabel: { shrink: true } }}
          data-agent-id="text-field-scheduled-at"
        />
        <HubTextField
          type="number"
          label={`${t.duration} (${t.minutes})`}
          value={form.draft.duration}
          onChange={form.field('duration')}
          sx={{ width: { xs: '100%', sm: 160 } }}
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
        <HubTextField
          label={t.roundLabel}
          value={form.draft.roundLabel}
          onChange={form.field('roundLabel')}
          sx={{ flex: 1 }}
          data-agent-id="text-field-round-label"
        />
        <HubTextField
          label={t.location}
          value={form.draft.location}
          onChange={form.field('location')}
          sx={{ flex: 1 }}
          data-agent-id="text-field-location"
        />
      </FieldRow>
      <HubTextField
        label={t.notes}
        value={form.draft.notes}
        onChange={form.field('notes')}
        multiline
        minRows={2}
        maxLength={2000}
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
