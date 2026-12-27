import { Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useUpdateApplication } from '../../services/api/applications';
import type { Application } from '../../services/types/application';
import { HubTextField } from './HubUi';

function NotesEditForm({
  application,
  onDone,
}: {
  application: Application;
  onDone: () => void;
}) {
  const { messages } = useTranslation();
  const updateMutation = useUpdateApplication();
  const [notesDraft, setNotesDraft] = useState(application.notes ?? '');

  const cancel = () => {
    setNotesDraft(application.notes ?? '');
    onDone();
  };

  return (
    <Stack spacing={1}>
      <HubTextField
        label={messages.applications.notes}
        value={notesDraft}
        onChange={setNotesDraft}
        multiline
        minRows={2}
        maxLength={2000}
        data-agent-id="notes-text-field-notes"
      />
      <NotesFormActions
        onSave={() => {
          const trimmed = notesDraft.trim();
          updateMutation.mutate({
            id: application.id,
            data: { notes: trimmed === '' ? null : trimmed },
          });
          onDone();
        }}
        onCancel={cancel}
      />
    </Stack>
  );
}

function NotesFormActions({
  onSave,
  onCancel,
}: {
  onSave: () => void;
  onCancel: () => void;
}) {
  const { messages } = useTranslation();
  return (
    <Stack direction="row" spacing={1}>
      <Button
        size="small"
        variant="contained"
        onClick={onSave}
        data-agent-id="button-save"
      >
        {messages.common.save}
      </Button>
      <Button size="small" onClick={onCancel} data-agent-id="button-cancel">
        {messages.common.cancel}
      </Button>
    </Stack>
  );
}

export function ApplicationNotes({
  application,
}: {
  application: Application;
}) {
  const { messages } = useTranslation();
  const [editingNotes, setEditingNotes] = useState(false);

  if (editingNotes) {
    return (
      <NotesEditForm
        application={application}
        onDone={() => {
          setEditingNotes(false);
        }}
      />
    );
  }
  return (
    <>
      {application.notes && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ whiteSpace: 'pre-wrap' }}
        >
          {application.notes}
        </Typography>
      )}
      <Button
        size="small"
        sx={{ alignSelf: 'flex-start', px: 0, minWidth: 0 }}
        onClick={() => {
          setEditingNotes(true);
        }}
        data-agent-id="button"
      >
        {application.notes ? messages.common.edit : messages.common.add}
      </Button>
    </>
  );
}
