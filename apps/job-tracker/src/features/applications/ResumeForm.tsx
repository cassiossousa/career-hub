import {
  Alert,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
} from '@mui/material';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import {
  type FormFeedback,
  useDocumentDraft,
} from '../../app/useDocumentDraft';
import { AccordionSection } from '../../components/AccordionSection/AccordionSection';
import { errorMessage } from '../../components/AsyncStatus/AsyncStatus';
import { DocumentEditorLayout } from '../../components/DocumentEditorLayout/DocumentEditorLayout';
import {
  BasicsEditor,
  CertificationEditor,
  EducationEditor,
  ExperienceEditor,
  LanguageEditor,
  ProjectEditor,
  SkillGroupsEditor,
} from '../../components/EntryEditors/EntryEditors';
import { UnsavedChangesDialog } from '../../components/UnsavedChangesDialog/UnsavedChangesDialog';
import { useTranslation } from '../../i18n/Provider';
import { isApiError } from '../../services/api/client';
import { useUpsertApplicationResume } from '../../services/api/resumes';
import { useSkillGroupLabels } from '../../services/api/skills';
import { toResumePdfDocument } from '../../services/resumePreview';
import { buildResumePreviewLabels } from '../../services/resumePreviewLabels';
import type { ResumeDocument } from '../../services/types/resume';
import { LOCALES, type Locale } from '../../types/i18n';

interface ResumeFormProps {
  applicationId: number;
  initial: ResumeDocument;
  locked: boolean;
  seededFromPortfolio: boolean;
  savedNotice: boolean;
  onSaved: () => void;
}

interface ResumeDraft {
  doc: ResumeDocument;
  setDoc: React.Dispatch<React.SetStateAction<ResumeDocument>>;
  setBaseline: (baseline: ResumeDocument) => void;
  setFeedback: React.Dispatch<React.SetStateAction<FormFeedback | null>>;
  set: <K extends keyof ResumeDocument>(
    key: K,
    value: ResumeDocument[K],
  ) => void;
  bind: <K extends keyof ResumeDocument>(
    key: K,
  ) => (value: ResumeDocument[K]) => void;
}

type ResumeMessages = ReturnType<typeof useTranslation>['messages'];

function reportResumeSubmitError(
  error: unknown,
  lockedText: string,
  setFeedback: (feedback: FormFeedback | null) => void,
) {
  if (isApiError(error) && error.code === 'resume_locked') {
    setFeedback({ type: 'error', text: lockedText });
    return;
  }
  setFeedback({ type: 'error', text: errorMessage(error) });
}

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
      onSuccess: () => {
        draft.setBaseline(draft.doc);
        onSaved();
      },
      onError: (error) => {
        reportResumeSubmitError(
          error,
          messages.resumes.lockedError,
          draft.setFeedback,
        );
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
  const groupLabelsQuery = useSkillGroupLabels();
  const { copy, labels } = useMemo(
    () =>
      buildResumePreviewLabels(messages, groupLabelsQuery.data?.groups ?? []),
    [messages, groupLabelsQuery.data],
  );
  const document = useMemo(
    () => toResumePdfDocument(doc, locale, copy),
    [doc, locale, copy],
  );
  return { document, labels };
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
    <FormControl size="small" sx={{ minWidth: 160 }}>
      <InputLabel>{messages.resumes.locale}</InputLabel>
      <Select
        value={draft.doc.locale}
        label={messages.resumes.locale}
        disabled={locked}
        onChange={(e) => {
          draft.setDoc((prev) => ({ ...prev, locale: e.target.value }));
        }}
      >
        {LOCALES.map((l) => (
          <MenuItem key={l} value={l}>
            {messages.common.locales[l]}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function SummaryTextField({
  draft,
  locked,
}: {
  draft: ResumeDraft;
  locked: boolean;
}) {
  const { messages } = useTranslation();
  const t = messages.resumes.sections;
  return (
    <AccordionSection title={t.summary}>
      <TextField
        label={t.summary}
        value={draft.doc.summary}
        onChange={(e) => {
          draft.set('summary', e.target.value);
        }}
        required
        multiline
        rows={4}
        fullWidth
        disabled={locked}
        slotProps={{ htmlInput: { maxLength: 2000 } }}
      />
    </AccordionSection>
  );
}

function ResumePrimarySections({
  draft,
  locked,
}: {
  draft: ResumeDraft;
  locked: boolean;
}) {
  const { messages } = useTranslation();
  const t = messages.resumes.sections;
  const { doc } = draft;
  return (
    <>
      <AccordionSection title={t.basics} defaultExpanded>
        <BasicsEditor
          value={doc.basics}
          onChange={draft.bind('basics')}
          disabled={locked}
        />
      </AccordionSection>
      <SummaryTextField draft={draft} locked={locked} />
      <AccordionSection title={t.experience}>
        <ExperienceEditor
          value={doc.experience}
          onChange={draft.bind('experience')}
          disabled={locked}
        />
      </AccordionSection>
      <AccordionSection title={t.projects}>
        <ProjectEditor
          value={doc.projects}
          onChange={draft.bind('projects')}
          disabled={locked}
        />
      </AccordionSection>
    </>
  );
}

function ResumeSecondarySections({
  draft,
  locked,
}: {
  draft: ResumeDraft;
  locked: boolean;
}) {
  const { messages } = useTranslation();
  const t = messages.resumes.sections;
  const { doc } = draft;
  return (
    <>
      <AccordionSection title={t.skillGroups}>
        <SkillGroupsEditor
          value={doc.skillGroups}
          onChange={draft.bind('skillGroups')}
          disabled={locked}
        />
      </AccordionSection>
      <AccordionSection title={t.education}>
        <EducationEditor
          value={doc.education}
          onChange={draft.bind('education')}
          disabled={locked}
        />
      </AccordionSection>
      <AccordionSection title={t.certifications}>
        <CertificationEditor
          value={doc.certifications}
          onChange={draft.bind('certifications')}
          disabled={locked}
        />
      </AccordionSection>
      <AccordionSection title={t.languages}>
        <LanguageEditor
          value={doc.languages}
          onChange={draft.bind('languages')}
          disabled={locked}
        />
      </AccordionSection>
    </>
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
      feedback={draft.feedback}
      previewTitle={messages.resumes.preview.title}
      previewDocument={preview.document}
      previewLabels={preview.labels}
      printLabel={messages.resumes.preview.downloadPdf}
      previewMode="multi-page"
    >
      <ResumeDocAlerts
        seededFromPortfolio={seededFromPortfolio}
        locked={locked}
      />
      <ResumeLocaleSelect draft={draft} locked={locked} />
      <ResumePrimarySections draft={draft} locked={locked} />
      <ResumeSecondarySections draft={draft} locked={locked} />
      <ResumeActionsRow
        isPending={submit.isPending}
        locked={locked}
        savedNotice={savedNotice}
      />
      <UnsavedChangesDialog blocker={draft.blocker} />
    </DocumentEditorLayout>
  );
}
