import { ResumePdfViewer } from '@career-hub/ui/components';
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
import { toResumePdfDocument } from '../../services/resumePreview';
import type { ResumeDocument } from '../../services/types/resume';
import type { TailoredResume } from '../../services/types/tailoring';
import { useResumePreviewLabels } from './useResumePreviewLabels';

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
  const {
    copy,
    labels,
    marginLabels,
    outputModeLabels,
    projectLayoutLabels,
    zoomLabels,
  } = useResumePreviewLabels(messages);
  const previewDocument = useMemo(
    () =>
      draft === null ? null : toResumePdfDocument(draft.document, locale, copy),
    [draft, locale, copy],
  );
  return {
    messages,
    labels,
    marginLabels,
    outputModeLabels,
    projectLayoutLabels,
    zoomLabels,
    previewDocument,
  };
}

function DraftDialogActions({
  draft,
  onUseDraft,
  onClose,
}: {
  draft: TailoredResume | null;
  onUseDraft: (document: ResumeDocument) => void;
  onClose: () => void;
}) {
  const { messages } = useTranslation();
  const t = messages.resumes.tailoring;
  return (
    <DialogActions>
      <Button onClick={onClose} data-agent-id="button-discard-draft">
        {t.discardDraft}
      </Button>
      <Button
        variant="contained"
        disabled={draft === null}
        onClick={() => {
          if (draft !== null) onUseDraft(draft.document);
          onClose();
        }}
        data-agent-id="button-use-draft"
      >
        {t.useDraft}
      </Button>
    </DialogActions>
  );
}

type DraftPreview = ReturnType<typeof useDraftPreview>;

function DraftDialogContent({
  draft,
  preview,
}: {
  draft: TailoredResume | null;
  preview: DraftPreview;
}) {
  const t = preview.messages.resumes.tailoring;
  return (
    <DialogContent>
      <Stack spacing={2} sx={{ mt: 1 }}>
        <Typography variant="body2" color="text.secondary">
          {t.draftNote}
        </Typography>
        {draft !== null && (
          <>
            <GuardAlert draft={draft} t={t} />
            {preview.previewDocument !== null && (
              <ResumePdfViewer
                mode="multi-page"
                document={preview.previewDocument}
                labels={preview.labels}
                projectLayoutLabels={preview.projectLayoutLabels}
                outputModeLabels={preview.outputModeLabels}
                zoomLabels={preview.zoomLabels}
                marginLabels={preview.marginLabels}
              />
            )}
          </>
        )}
      </Stack>
    </DialogContent>
  );
}

export function DraftPreviewDialog({
  draft,
  open,
  onUseDraft,
  onClose,
}: DraftPreviewDialogProps) {
  const preview = useDraftPreview(draft);
  const t = preview.messages.resumes.tailoring;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{t.draftTitle}</DialogTitle>
      <DraftDialogContent draft={draft} preview={preview} />
      <DraftDialogActions
        draft={draft}
        onUseDraft={onUseDraft}
        onClose={onClose}
      />
    </Dialog>
  );
}
