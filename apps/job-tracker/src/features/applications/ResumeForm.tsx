import { errorMessage } from '@career-hub/ui/components';
import { Alert, Button, Stack } from '@mui/material';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { useDocumentDraft } from '../../app/useDocumentDraft';
import { DocumentEditorLayout } from '../../components/DocumentEditorLayout/DocumentEditorLayout';
import { LocaleSelect } from '../../components/LocaleSelect/LocaleSelect';
import { UnsavedChangesDialog } from '../../components/UnsavedChangesDialog/UnsavedChangesDialog';
import { useTranslation } from '../../i18n/Provider';
import { isApiError } from '../../services/api/client/errors';
import { useUpsertApplicationResume } from '../../services/api/resumes';
import { toResumePdfDocument } from '../../services/resumePreview';
import type { ResumeDocument } from '../../services/types/resume';
import type { Locale } from '../../types/locale';
import { ResumeDocSections, type ResumeDraft } from './ResumeFormSections';
import { useResumePreviewLabels } from './useResumePreviewLabels';

interface ResumeFormProps {
  applicationId: number;
  initial: ResumeDocument;
  locked: boolean;
  seededFromPortfolio: boolean;
  savedNotice: boolean;
  onSaved: () => void;
}

type ResumeMessages = ReturnType<typeof useTranslation>['messages'];

function useResumeSubmit({
  applicationId,
  draft,
  onSaved,
}: {
  applicationId: number;
  draft: ResumeDraft;
  onSaved: () => void;
}) {
  const { messages } = useTranslation();
  const { mutate: upsertResume, isPending } =
    useUpsertApplicationResume(applicationId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    draft.setFeedback(null);
    upsertResume(draft.doc, {
      onSuccess: (resume) => {
        // The API re-derives skillGroups on read; adopt them so the preview
        // reflects the saved text instead of the pre-edit derivation.
        const saved = {
          ...draft.doc,
          skillGroups: resume.skillGroups ?? draft.doc.skillGroups,
        };
        draft.setDoc(saved);
        draft.setBaseline(saved);
        onSaved();
      },
      onError: (error) => {
        if (isApiError(error) && error.code === 'resume_locked') {
          draft.setFeedback({
            type: 'error',
            text: messages.resumes.lockedError,
          });
          return;
        }
        draft.setFeedback({ type: 'error', text: errorMessage(error) });
      },
    });
  };

  return { handleSubmit, isPending };
}

function useResumePreview(
  doc: ResumeDocument,
  messages: ResumeMessages,
  locale: Locale,
) {
  const {
    copy,
    labels,
    marginLabels,
    outputModeLabels,
    projectLayoutLabels,
    zoomLabels,
  } = useResumePreviewLabels(messages);
  const document = useMemo(
    () => toResumePdfDocument(doc, locale, copy),
    [doc, locale, copy],
  );
  return {
    document,
    labels,
    marginLabels,
    outputModeLabels,
    projectLayoutLabels,
    zoomLabels,
  };
}

function ResumeDocAlerts({
  seededFromPortfolio,
  locked,
}: {
  seededFromPortfolio: boolean;
  locked: boolean;
}) {
  const { messages } = useTranslation();
  return (
    <>
      {seededFromPortfolio && !locked && (
        <Alert severity="info">{messages.resumes.seededNotice}</Alert>
      )}
      {locked && <Alert severity="warning">{messages.resumes.locked}</Alert>}
    </>
  );
}

function ResumeLocaleSelect({
  draft,
  locked,
}: {
  draft: ResumeDraft;
  locked: boolean;
}) {
  const { messages } = useTranslation();
  return (
    <LocaleSelect
      value={draft.doc.locale}
      onChange={(locale) => {
        draft.setDoc((prev) => ({ ...prev, locale }));
      }}
      label={messages.resumes.locale}
      disabled={locked}
      sx={{ minWidth: 160 }}
      data-agent-id="locale-select-locale"
    />
  );
}

function ResumeActionsRow({
  isPending,
  locked,
  savedNotice,
}: {
  isPending: boolean;
  locked: boolean;
  savedNotice: boolean;
}) {
  const { messages } = useTranslation();
  const navigate = useNavigate();
  return (
    <>
      <Stack direction="row" spacing={1}>
        <Button
          type="submit"
          variant="contained"
          disabled={isPending || locked}
        >
          {isPending ? messages.common.saving : messages.common.save}
        </Button>
        <Button
          variant="text"
          onClick={() => {
            void navigate(routePaths.applications);
          }}
          data-agent-id="button-back"
        >
          {messages.common.back}
        </Button>
      </Stack>
      {savedNotice && <Alert severity="success">{messages.common.saved}</Alert>}
    </>
  );
}

export function ResumeForm({
  applicationId,
  initial,
  locked,
  seededFromPortfolio,
  savedNotice,
  onSaved,
}: ResumeFormProps) {
  const { messages, locale } = useTranslation();
  const draft = useDocumentDraft(initial, !locked);
  const submit = useResumeSubmit({ applicationId, draft, onSaved });
  const preview = useResumePreview(draft.doc, messages, locale);

  return (
    <DocumentEditorLayout
      onSubmit={submit.handleSubmit}
      label={messages.resumes.title}
      feedback={draft.feedback}
      previewTitle={messages.resumes.preview.title}
      previewDocument={preview.document}
      previewLabels={preview.labels}
      projectLayoutLabels={preview.projectLayoutLabels}
      outputModeLabels={preview.outputModeLabels}
      zoomLabels={preview.zoomLabels}
      marginLabels={preview.marginLabels}
      printLabel={messages.resumes.preview.downloadPdf}
      previewMode="multi-page"
      data-agent-id="document-editor-layout-title"
    >
      <ResumeDocAlerts
        seededFromPortfolio={seededFromPortfolio}
        locked={locked}
      />
      <ResumeLocaleSelect draft={draft} locked={locked} />
      <ResumeDocSections draft={draft} locked={locked} />
      <ResumeActionsRow
        isPending={submit.isPending}
        locked={locked}
        savedNotice={savedNotice}
      />
      <UnsavedChangesDialog blocker={draft.blocker} />
    </DocumentEditorLayout>
  );
}
