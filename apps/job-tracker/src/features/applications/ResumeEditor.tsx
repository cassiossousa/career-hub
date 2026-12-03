import { Stack, Typography } from '@mui/material';
import { useState } from 'react';
import {
  EmptyState,
  LoadingState,
} from '../../components/AsyncStatus/AsyncStatus';
import { useTranslation } from '../../i18n/Provider';
import { useApplication } from '../../services/api/applications';
import { type JobSummary, useJobSummaries } from '../../services/api/jobs';
import { usePortfolio } from '../../services/api/portfolio';
import { useApplicationResume } from '../../services/api/resumes';
import { toPortfolioLanguage } from '../../services/resumePreview';
import type { Application } from '../../services/types/application';
import type { PortfolioContent } from '../../services/types/portfolio';
import type { Resume, ResumeDocument } from '../../services/types/resume';
import type { Locale } from '../../types/i18n';
import { QueryErrorState } from './HubUi';
import { ResumeForm } from './ResumeForm';
import { TailoringSuggestionsCard } from './TailoringSuggestionsCard';
import { useApplicationIdParam } from './useApplicationIdParam';

function isResumeLocked(
  applicationStatus: string,
  resume: Resume | null,
): boolean {
  return applicationStatus !== 'saved' || resume?.submittedAt != null;
}

function orEmpty<T>(value: T[] | null | undefined): T[] {
  return value ?? [];
}

function resumeToDocument(resume: Resume): ResumeDocument {
  return {
    locale: resume.locale,
    summary: resume.summary,
    basics: resume.basics,
    experience: orEmpty(resume.experience),
    education: orEmpty(resume.education),
    certifications: orEmpty(resume.certifications),
    languages: orEmpty(resume.languages),
    projects: orEmpty(resume.projects),
    skillGroups: orEmpty(resume.skillGroups),
    schemaVersion: resume.schemaVersion,
  };
}

function portfolioBasics(content: PortfolioContent | undefined) {
  return content?.basics ?? { fullName: '', links: [] };
}

function portfolioSummary(
  content: PortfolioContent | undefined,
  basics: ReturnType<typeof portfolioBasics>,
): string {
  if (content?.summary !== undefined && content.summary.trim() !== '') {
    return content.summary;
  }
  return basics.headline ?? '';
}

function seededLanguages(
  content: PortfolioContent | undefined,
  locale: string,
) {
  return orEmpty(content?.languages).map((entry) =>
    toPortfolioLanguage(entry, locale),
  );
}

function seedDocumentFromPortfolio(
  documents: Record<string, PortfolioContent>,
  locale: string,
): ResumeDocument {
  const content = documents[locale] ?? Object.values(documents)[0];
  const basics = portfolioBasics(content);
  return {
    locale,
    summary: portfolioSummary(content, basics),
    basics,
    experience: orEmpty(content?.experience),
    skillGroups: orEmpty(content?.skillGroups),
    projects: orEmpty(content?.projects),
    education: [],
    certifications: [],
    languages: seededLanguages(content, locale),
  };
}

function initialResumeDocument(
  resume: Resume | null,
  draftDocument: ResumeDocument | null,
  documents: Record<string, PortfolioContent>,
  locale: Locale,
): ResumeDocument {
  if (draftDocument !== null) return draftDocument;
  if (resume !== null) return resumeToDocument(resume);
  return seedDocumentFromPortfolio(documents, locale);
}

function useResumeEditorData() {
  const { locale } = useTranslation();
  const applicationId = useApplicationIdParam();
  const enabled = applicationId !== null;
  const applicationQuery = useApplication(applicationId ?? 0, { enabled });
  const resumeQuery = useApplicationResume(applicationId ?? 0, { enabled });
  const portfolioQuery = usePortfolio({
    enabled: enabled && resumeQuery.data === null,
  });
  const jobSummaries = useJobSummaries();
  const [savedNotice, setSavedNotice] = useState(false);
  const [draftDocument, setDraftDocument] = useState<ResumeDocument | null>(
    null,
  );
  return {
    applicationId,
    applicationQuery,
    resumeQuery,
    portfolioQuery,
    jobSummaries,
    locale,
    savedNotice,
    setSavedNotice,
    draftDocument,
    setDraftDocument,
  };
}

type ResumeEditorData = ReturnType<typeof useResumeEditorData>;

interface ReadyPhase {
  status: 'ready';
  applicationId: number;
  application: Application;
  resume: Resume | null;
  initial: ResumeDocument;
  locked: boolean;
  seededFromPortfolio: boolean;
  hasDraft: boolean;
  jobSummary: JobSummary | undefined;
}

type ResumeEditorPhase =
  | { status: 'missing' }
  | { status: 'loading' }
  | { status: 'error'; error: unknown; refetch: () => void }
  | ReadyPhase;

function resumeEditorLoading(data: ResumeEditorData): boolean {
  return (
    data.applicationQuery.isLoading ||
    data.resumeQuery.isLoading ||
    (data.resumeQuery.data === null && data.portfolioQuery.isLoading)
  );
}

function readyPhase(
  data: ResumeEditorData,
  applicationId: number,
  application: Application,
): ReadyPhase {
  const resume = data.resumeQuery.data ?? null;
  const documents = data.portfolioQuery.data?.documents ?? {};
  return {
    status: 'ready',
    applicationId,
    application,
    resume,
    initial: initialResumeDocument(
      resume,
      data.draftDocument,
      documents,
      data.locale,
    ),
    locked: isResumeLocked(application.status, resume),
    seededFromPortfolio: resume === null,
    hasDraft: data.draftDocument !== null,
    jobSummary: data.jobSummaries.get(application.jobId),
  };
}

function resumeEditorPhase(data: ResumeEditorData): ResumeEditorPhase {
  if (data.applicationId === null) return { status: 'missing' };
  if (resumeEditorLoading(data)) return { status: 'loading' };
  const queryError = data.applicationQuery.error ?? data.resumeQuery.error;
  if (queryError !== null) {
    return {
      status: 'error',
      error: queryError,
      refetch: () => {
        void data.applicationQuery.refetch();
        void data.resumeQuery.refetch();
      },
    };
  }
  const application = data.applicationQuery.data;
  if (application === undefined) return { status: 'missing' };
  return readyPhase(data, data.applicationId, application);
}

function ResumeEditorHeader({
  embedded,
  phase,
}: {
  embedded: boolean;
  phase: ReadyPhase;
}) {
  const { messages } = useTranslation();
  if (embedded) return null;
  const jobSummary = phase.jobSummary;
  return (
    <Stack spacing={0.5}>
      <Typography component="h1" variant="h5">
        {messages.resumes.title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {jobSummary?.title ?? `Job #${phase.application.jobId}`}
        {jobSummary != null && ` - ${jobSummary.company}`}
      </Typography>
    </Stack>
  );
}

function resumeFormKey(phase: ReadyPhase): string {
  const resumePart = phase.resume?.id ?? 'draft';
  const docPart = phase.hasDraft ? 'tailored' : 'base';
  return `${phase.applicationId}-${resumePart}-${docPart}`;
}

function ResumeEditorReady({
  embedded,
  phase,
  data,
}: {
  embedded: boolean;
  phase: ReadyPhase;
  data: ResumeEditorData;
}) {
  return (
    <Stack spacing={3}>
      <ResumeEditorHeader embedded={embedded} phase={phase} />
      {!phase.locked && (
        <TailoringSuggestionsCard
          applicationId={phase.applicationId}
          canTailor={phase.resume !== null}
          onUseDraft={data.setDraftDocument}
        />
      )}
      <ResumeForm
        key={resumeFormKey(phase)}
        applicationId={phase.applicationId}
        initial={phase.initial}
        locked={phase.locked}
        seededFromPortfolio={phase.seededFromPortfolio}
        savedNotice={data.savedNotice}
        onSaved={() => {
          data.setSavedNotice(true);
          data.setDraftDocument(null);
        }}
      />
    </Stack>
  );
}

export function ResumeEditor({ embedded = false }: { embedded?: boolean }) {
  const { messages } = useTranslation();
  const data = useResumeEditorData();
  const phase = resumeEditorPhase(data);

  if (phase.status === 'missing') {
    return <EmptyState title={messages.common.notFound} />;
  }
  if (phase.status === 'loading') {
    return <LoadingState label={messages.common.loading} />;
  }
  if (phase.status === 'error') {
    return (
      <QueryErrorState
        query={{ error: phase.error, refetch: phase.refetch }}
        subject={messages.resumes.title}
      />
    );
  }
  return <ResumeEditorReady embedded={embedded} phase={phase} data={data} />;
}
