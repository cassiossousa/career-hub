import { Chip, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { EmptyState } from '../../components/AsyncStatus/AsyncStatus';
import { EnumSelectField } from '../../components/EnumSelectField/EnumSelectField';
import { useTranslation } from '../../i18n/Provider';
import {
  useCreateInterview,
  useDeleteInterview,
  useInterviews,
} from '../../services/api/interviews';
import type { Application } from '../../services/types/application';
import {
  INTERVIEW_MODES,
  INTERVIEW_OUTCOMES,
  type Interview,
  type InterviewCreate,
  type InterviewMode,
  type InterviewOutcome,
} from '../../services/types/interview';
import {
  AddItemButton,
  FieldRow,
  ItemCard,
  ItemDeleteButton,
  ItemHeader,
  joinedMeta,
  MetaText,
  MutationFormActions,
  PanelGate,
} from './HubUi';
import { NotesTextField } from './NotesTextField';

type CreateInterviewMutation = ReturnType<typeof useCreateInterview>;
type InterviewsMessages = ReturnType<
  typeof useTranslation
>['messages']['applicationHub']['interviews'];

function InterviewsList({
  interviews,
  applicationId,
  showForm,
  onShowForm,
  onHideForm,
  createMutation,
  emptyText,
  addLabel,
}: {
  interviews: Interview[];
  applicationId: number;
  showForm: boolean;
  onShowForm: () => void;
  onHideForm: () => void;
  createMutation: CreateInterviewMutation;
  emptyText: string;
  addLabel: string;
}) {
  const sorted = interviews.toSorted(
    (a, b) =>
      new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
  );
  return (
    <Stack spacing={2} sx={{ maxWidth: 720 }}>
      {sorted.length === 0 && !showForm && <EmptyState title={emptyText} />}
      {sorted.map((interview) => (
        <InterviewRow
          key={interview.id}
          interview={interview}
          applicationId={applicationId}
        />
      ))}
      {showForm ? (
        <InterviewForm createMutation={createMutation} onDone={onHideForm} />
      ) : (
        <AddItemButton label={addLabel} onClick={onShowForm} />
      )}
    </Stack>
  );
}

export function HubInterviews({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const interviewsQuery = useInterviews(application.id);
  const createMutation = useCreateInterview(application.id);
  const [showForm, setShowForm] = useState(false);

  return (
    <PanelGate
      query={interviewsQuery}
      subject={messages.applicationHub.tabs.interviews}
    >
      {(page) => (
        <InterviewsList
          interviews={page.interviews}
          applicationId={application.id}
          showForm={showForm}
          onShowForm={() => {
            setShowForm(true);
          }}
          onHideForm={() => {
            setShowForm(false);
          }}
          createMutation={createMutation}
          emptyText={messages.applicationHub.interviews.empty}
          addLabel={messages.applicationHub.interviews.add}
        />
      )}
    </PanelGate>
  );
}

function InterviewRow({
  interview,
  applicationId,
}: {
  interview: Interview;
  applicationId: number;
}) {
  const { locale, messages } = useTranslation();
  const t = messages.applicationHub.interviews;
  const deleteMutation = useDeleteInterview(applicationId);

  return (
    <ItemCard>
      <ItemHeader
        title={new Date(interview.scheduledAt).toLocaleString(locale)}
      >
        <Chip size="small" label={t.modes[interview.mode]} />
        <Chip
          size="small"
          color={interview.outcome === 'completed' ? 'success' : 'default'}
          label={t.outcomes[interview.outcome]}
        />
        <ItemDeleteButton
          label={t.delete}
          pending={deleteMutation.isPending}
          onClick={() => {
            deleteMutation.mutate(interview.id);
          }}
        />
      </ItemHeader>
      <MetaText
        text={joinedMeta([
          interview.roundLabel,
          interview.location,
          interview.durationMinutes === null
            ? null
            : `${interview.durationMinutes} ${t.minutes}`,
        ])}
      />
      {interview.notes !== null && interview.notes !== '' && (
        <Typography variant="body2">{interview.notes}</Typography>
      )}
    </ItemCard>
  );
}

interface InterviewFormProps {
  createMutation: ReturnType<typeof useCreateInterview>;
  onDone: () => void;
}

interface InterviewCreateInput {
  scheduledAt: string;
  mode: InterviewMode;
  outcome: InterviewOutcome;
  durationMs: number | null;
  roundLabel: string;
  location: string;
  notes: string;
}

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

function ModeOutcomeFields({
  form,
  t,
}: {
  form: InterviewFormState;
  t: InterviewsMessages;
}) {
  return (
    <FieldRow>
      <EnumSelectField
        label={t.mode}
        value={form.mode}
        options={INTERVIEW_MODES}
        optionLabel={(option) => t.modes[option]}
        onChange={form.setMode}
      />
      <EnumSelectField
        label={t.outcome}
        value={form.outcome}
        options={INTERVIEW_OUTCOMES}
        optionLabel={(option) => t.outcomes[option]}
        onChange={form.setOutcome}
      />
    </FieldRow>
  );
}

function ScheduleFields({
  form,
  t,
}: {
  form: InterviewFormState;
  t: InterviewsMessages;
}) {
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
        />
      </FieldRow>
      <ModeOutcomeFields form={form} t={t} />
    </>
  );
}

function DetailFields({
  form,
  t,
}: {
  form: InterviewFormState;
  t: InterviewsMessages;
}) {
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
        />
        <TextField
          size="small"
          label={t.location}
          value={form.location}
          onChange={(e) => {
            form.setLocation(e.target.value);
          }}
          sx={{ flex: 1 }}
        />
      </FieldRow>
      <NotesTextField
        label={t.notes}
        value={form.notes}
        onChange={form.setNotes}
      />
    </>
  );
}

function InterviewForm({ createMutation, onDone }: InterviewFormProps) {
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
      />
    </Stack>
  );
}
