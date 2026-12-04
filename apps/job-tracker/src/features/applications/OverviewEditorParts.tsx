import { Button, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useUpdateApplication } from '../../services/api/applications';
import type {
  Application,
  ApplicationUpdate,
} from '../../services/types/application';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateTimeLocal(iso: string | null): string {
  if (iso === null) return '';
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function useNotesFollowUpDraft(application: Application) {
  const [notesDraft, setNotesDraft] = useState(application.notes ?? '');
  const [followUpDraft, setFollowUpDraft] = useState(() =>
    toDateTimeLocal(application.followUpAt),
  );
  const [savedFlash, setSavedFlash] = useState(false);

  const draftFollowUpMs =
    followUpDraft === '' ? null : new Date(followUpDraft).getTime();
  const savedFollowUpMs =
    application.followUpAt === null
      ? null
      : new Date(application.followUpAt).getTime();
  const dirty =
    notesDraft.trim() !== (application.notes ?? '') ||
    draftFollowUpMs !== savedFollowUpMs;

  const buildUpdate = (): ApplicationUpdate => {
    const data: ApplicationUpdate = {};
    const trimmed = notesDraft.trim();
    if (trimmed !== (application.notes ?? '')) {
      data.notes = trimmed === '' ? null : trimmed;
    }
    if (draftFollowUpMs !== savedFollowUpMs) {
      data.followUpAt =
        draftFollowUpMs === null
          ? null
          : new Date(draftFollowUpMs).toISOString();
    }
    return data;
  };

  return {
    notesDraft,
    setNotesDraft,
    followUpDraft,
    setFollowUpDraft,
    savedFlash,
    dirty,
    buildUpdate,
    markSaved: () => {
      setSavedFlash(true);
    },
  };
}

export function OverviewDates({ application }: { application: Application }) {
  const { locale, messages } = useTranslation();
  const t = messages.applicationHub.overview;
  return (
    <Typography variant="body2" color="text.secondary">
      {t.appliedAt}:{' '}
      {application.appliedAt === null
        ? '-'
        : new Date(application.appliedAt).toLocaleDateString(locale)}
      {' | '}
      {t.statusChangedAt}:{' '}
      {new Date(application.statusChangedAt).toLocaleString(locale)}
    </Typography>
  );
}

export function useOverviewSave(
  application: Application,
  draft: ReturnType<typeof useNotesFollowUpDraft>,
) {
  const updateMutation = useUpdateApplication();
  const applyUpdate = (data: ApplicationUpdate) => {
    updateMutation.mutate(
      { id: application.id, data },
      { onSuccess: draft.markSaved },
    );
  };
  const saveNotes = () => {
    const data = draft.buildUpdate();
    if (Object.keys(data).length > 0) applyUpdate(data);
  };
  return { applyUpdate, saveNotes, isPending: updateMutation.isPending };
}

export function OverviewSaveRow({
  dirty,
  pending,
  savedFlash,
  saveLabel,
  savedLabel,
  onSave,
}: {
  dirty: boolean;
  pending: boolean;
  savedFlash: boolean;
  saveLabel: string;
  savedLabel: string;
  onSave: () => void;
}) {
  return (
    <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
      <Button
        variant="contained"
        size="small"
        disabled={!dirty || pending}
        onClick={onSave}
        data-agent-id="button-save-label"
      >
        {saveLabel}
      </Button>
      {savedFlash && (
        <Typography variant="body2" color="text.secondary">
          {savedLabel}
        </Typography>
      )}
    </Stack>
  );
}

export function FollowUpField({
  value,
  onChange,
  'data-agent-id': agentId,
}: {
  value: string;
  onChange: (value: string) => void;
  'data-agent-id'?: string | undefined;
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.overview;
  return (
    <TextField
      size="small"
      type="datetime-local"
      label={t.followUp}
      helperText={t.followUpHint}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      slotProps={{ inputLabel: { shrink: true } }}
      data-agent-id={agentId ?? 'text-field-follow-up'}
    />
  );
}
