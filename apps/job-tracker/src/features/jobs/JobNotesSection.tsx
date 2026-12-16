import DeleteIcon from '@mui/icons-material/Delete';
import {
  Button,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import {
  useAddJobNote,
  useDeleteJobNote,
  useJobNotes,
} from '../../services/api/jobAnnotations';
import type { JobNote } from '../../services/types/job';

function JobNoteRow({
  note,
  onDelete,
}: {
  note: JobNote;
  onDelete: (noteId: number) => void;
}) {
  const { messages, locale } = useTranslation();
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
      <Stack spacing={0.5} sx={{ flex: 1 }}>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
          {note.body}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {new Date(note.createdAt).toLocaleString(locale)}
        </Typography>
      </Stack>
      <IconButton
        size="small"
        aria-label={messages.jobs.deleteNote}
        onClick={() => {
          onDelete(note.id);
        }}
        data-agent-id="button-delete-note"
      >
        <DeleteIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}

function JobNoteComposer({ jobId }: { jobId: number }) {
  const { messages } = useTranslation();
  const addMutation = useAddJobNote(jobId);
  const [draft, setDraft] = useState('');
  const trimmed = draft.trim();
  return (
    <Stack spacing={1}>
      <TextField
        multiline
        minRows={2}
        size="small"
        label={messages.jobs.notePlaceholder}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        data-agent-id="input-note-body"
      />
      <Button
        size="small"
        variant="contained"
        sx={{ alignSelf: 'flex-start' }}
        disabled={trimmed === '' || addMutation.isPending}
        onClick={() => {
          addMutation.mutate(
            { body: trimmed },
            {
              onSuccess: () => {
                setDraft('');
              },
            },
          );
        }}
        data-agent-id="button-add-note"
      >
        {messages.jobs.addNote}
      </Button>
    </Stack>
  );
}

export function JobNotesSection({ jobId }: { jobId: number }) {
  const { messages } = useTranslation();
  const notesQuery = useJobNotes(jobId);
  const deleteMutation = useDeleteJobNote(jobId);
  const notes = notesQuery.data?.notes ?? [];
  return (
    <Stack spacing={1}>
      <Typography variant="h6" component="h2">
        {messages.jobs.notesTitle}
      </Typography>
      {notesQuery.isLoading ? null : notes.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {messages.jobs.notesEmpty}
        </Typography>
      ) : (
        notes.map((note) => (
          <JobNoteRow
            key={note.id}
            note={note}
            onDelete={(noteId) => {
              deleteMutation.mutate(noteId);
            }}
          />
        ))
      )}
      <JobNoteComposer jobId={jobId} />
    </Stack>
  );
}
