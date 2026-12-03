import { PagedResumePdfViewer } from '@career-hub/ui/components';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useMemo } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useSkillGroupLabels } from '../../services/api/skills';
import { toResumePdfDocument } from '../../services/resumePreview';
import { buildResumePreviewLabels } from '../../services/resumePreviewLabels';
import type { ResumeDocument } from '../../services/types/resume';
import type { TailoredResume } from '../../services/types/tailoring';

interface DraftPreviewDialogProps {
  draft: TailoredResume | null;
  open: boolean;
  onUseDraft: (document: ResumeDocument) => void;
  onClose: () => void;
}

type TailoringMessages = ReturnType<
  typeof useTranslation
>['messages']['resumes']['tailoring'];

function GuardAlert({
  draft,
  t,
}: {
  draft: TailoredResume;
  t: TailoringMessages;
}) {
  return (
    <Alert severity={draft.guard.passed ? 'success' : 'warning'}>
      {draft.guard.passed ? t.guardPassed : t.guardFailed}
      {!draft.guard.passed && draft.guard.violations.length > 0 && (
        <span>
          {' '}
          {t.violations}: {draft.guard.violations.join(', ')}
        </span>
      )}
    </Alert>
  );
}

function useDraftPreview(draft: TailoredResume | null) {
  const { messages, locale } = useTranslation();
  const groupLabelsQuery = useSkillGroupLabels();
  const { copy, labels } = useMemo(
    () =>
      buildResumePreviewLabels(messages, groupLabelsQuery.data?.groups ?? []),
    [messages, groupLabelsQuery.data],
  );
  const previewDocument = useMemo(
    () =>
      draft === null ? null : toResumePdfDocument(draft.document, locale, copy),
    [draft, locale, copy],
  );
  return { messages, labels, previewDocument };
}

export function DraftPreviewDialog({
  draft,
  open,
  onUseDraft,
  onClose,
}: DraftPreviewDialogProps) {
  const { messages, labels, previewDocument } = useDraftPreview(draft);
  const t = messages.resumes.tailoring;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{t.draftTitle}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            {t.draftNote}
          </Typography>
          {draft !== null && (
            <>
              <GuardAlert draft={draft} t={t} />
              {previewDocument !== null && (
                <PagedResumePdfViewer
                  document={previewDocument}
                  labels={labels}
                />
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t.discardDraft}</Button>
        <Button
          variant="contained"
          disabled={draft === null}
          onClick={() => {
            if (draft !== null) onUseDraft(draft.document);
            onClose();
          }}
        >
          {t.useDraft}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
