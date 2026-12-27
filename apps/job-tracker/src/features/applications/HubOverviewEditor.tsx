import { Stack } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { Application } from '../../services/types/application';
import { HubTextField } from './HubUi';
import {
  FollowUpField,
  OverviewDates,
  OverviewSaveRow,
  useNotesFollowUpDraft,
  useOverviewSave,
} from './OverviewEditorParts';
import { StatusAdvanceControl } from './StatusAdvanceControl';

export function OverviewEditor({
  application,
  title,
}: {
  application: Application;
  title: string;
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.overview;
  const draft = useNotesFollowUpDraft(application);
  const save = useOverviewSave(application, draft);

  return (
    <Stack spacing={2} sx={{ maxWidth: 560 }}>
      <StatusAdvanceControl
        application={application}
        title={title}
        applyUpdate={save.applyUpdate}
      />
      <FollowUpField
        value={draft.followUpDraft}
        onChange={draft.setFollowUpDraft}
        data-agent-id="follow-up-field"
      />
      <HubTextField
        label={t.notes}
        value={draft.notesDraft}
        onChange={draft.setNotesDraft}
        multiline
        minRows={3}
        maxLength={2000}
        data-agent-id="notes-text-field-notes"
      />
      <OverviewSaveRow
        dirty={draft.dirty}
        pending={save.isPending}
        savedFlash={draft.savedFlash}
        saveLabel={t.save}
        savedLabel={messages.common.saved}
        onSave={save.saveNotes}
      />
      <OverviewDates application={application} />
    </Stack>
  );
}
