import { Alert, Button, Stack, TextField } from '@mui/material';
import { type ComponentType, useMemo } from 'react';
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
import { LocaleSelect } from '../../components/LocaleSelect/LocaleSelect';
import { UnsavedChangesDialog } from '../../components/UnsavedChangesDialog/UnsavedChangesDialog';
import { useTranslation } from '../../i18n/Provider';
import { isApiError } from '../../services/api/client';
import { useUpsertApplicationResume } from '../../services/api/resumes';
import { toResumePdfDocument } from '../../services/resumePreview';
import type { ResumeDocument } from '../../services/types/resume';
import type { Locale } from '../../types/i18n';
import { useResumePreviewLabels } from './useResumePreviewLabels';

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
  const { copy, labels } = useResumePreviewLabels(messages);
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
    <LocaleSelect
      value={draft.doc.locale}
      onChange={(locale) => {
        draft.setDoc((prev) => ({ ...prev, locale }));
      }}
      label={messages.resumes.locale}
      disabled={locked}
      sx={{ minWidth: 160 }}
    />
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

interface EditorAccordionProps<V> {
  title: string;
  value: V;
  onChange: (value: V) => void;
  disabled: boolean;
  Editor: ComponentType<{
    value: V;
    onChange: (value: V) => void;
    disabled?: boolean | undefined;
  }>;
  defaultExpanded?: boolean | undefined;
}

function EditorAccordion<V>({
  title,
  value,
  onChange,
  disabled,
  Editor,
  defaultExpanded,
}: EditorAccordionProps<V>) {
  return (
    <AccordionSection title={title} defaultExpanded={defaultExpanded}>
      <Editor value={value} onChange={onChange} disabled={disabled} />
    </AccordionSection>
  );
}

interface ResumeSectionEditorProps<V> {
  value: V;
  onChange: (value: V) => void;
  disabled?: boolean | undefined;
}

function makeResumeSection<K extends keyof ResumeDocument>(
  key: K,
  Editor: ComponentType<ResumeSectionEditorProps<ResumeDocument[K]>>,
) {
  return function ResumeSection({
    title,
    defaultExpanded,
    draft,
    locked,
  }: {
    title: string;
    defaultExpanded?: boolean | undefined;
    draft: ResumeDraft;
    locked: boolean;
  }) {
    return (
      <EditorAccordion
        title={title}
        defaultExpanded={defaultExpanded}
        value={draft.doc[key]}
        onChange={draft.bind(key)}
        disabled={locked}
        Editor={Editor}
      />
    );
  };
}

const BasicsSection = makeResumeSection('basics', BasicsEditor);
const ExperienceSection = makeResumeSection('experience', ExperienceEditor);
const ProjectsSection = makeResumeSection('projects', ProjectEditor);
const SkillGroupsSection = makeResumeSection('skillGroups', SkillGroupsEditor);
const EducationSection = makeResumeSection('education', EducationEditor);
const CertificationsSection = makeResumeSection(
  'certifications',
  CertificationEditor,
);
const LanguagesSection = makeResumeSection('languages', LanguageEditor);

function ResumeDocSections({
  draft,
  locked,
}: {
  draft: ResumeDraft;
  locked: boolean;
}) {
  const { messages } = useTranslation();
  const t = messages.resumes.sections;
  const sections = [
    { Section: ExperienceSection, title: t.experience },
    { Section: ProjectsSection, title: t.projects },
    { Section: SkillGroupsSection, title: t.skillGroups },
    { Section: EducationSection, title: t.education },
    { Section: CertificationsSection, title: t.certifications },
    { Section: LanguagesSection, title: t.languages },
  ];
  return (
    <>
      <BasicsSection
        title={t.basics}
        defaultExpanded
        draft={draft}
        locked={locked}
      />
      <SummaryTextField draft={draft} locked={locked} />
      {sections.map(({ Section, title }) => (
        <Section key={title} title={title} draft={draft} locked={locked} />
      ))}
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
