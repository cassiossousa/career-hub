import type {
  ResumePdfMarginLabels,
  ResumePdfViewerLabels,
  ResumePdfZoomLabels,
  ResumeProjectLayoutLabels,
} from '@career-hub/ui/components';
import { ResumePdfViewer } from '@career-hub/ui/components';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import type { useDocumentDraft } from '../../app/useDocumentDraft';
import { AccordionSection } from '../../components/AccordionSection/AccordionSection';
import { QueryErrorAlert } from '../../components/AsyncStatus/QueryStatus';
import { BasicsEditor } from '../../components/EntryEditors/BasicsEditor';
import { ExperienceEditor } from '../../components/EntryEditors/ExperienceEditor';
import { PortfolioLanguagesEditor } from '../../components/EntryEditors/PortfolioLanguagesEditor';
import { ProjectEditor } from '../../components/EntryEditors/ProjectEditor';
import { StringListEditor } from '../../components/EntryEditors/StringListEditor';
import { FormCard } from '../../components/FormCard/FormCard';
import { UnsavedChangesDialog } from '../../components/UnsavedChangesDialog/UnsavedChangesDialog';
import { useTranslation } from '../../i18n/Provider';
import type { toPortfolioPdfDocument } from '../../services/resumePreview';
import type { PortfolioContent } from '../../services/types/portfolio';
import type { Locale } from '../../types/locale';
import type { SkillData } from './portfolioSkillData';

export type PortfolioDraft = ReturnType<
  typeof useDocumentDraft<PortfolioContent>
>;

interface PortfolioSectionsProps {
  doc: PortfolioContent;
  draft: PortfolioDraft;
  locale: Locale;
  skillNames: readonly string[];
  skillCatalogReady: boolean;
}

function SummarySection({
  doc,
  draft,
  skillNames,
  skillCatalogReady,
}: Omit<PortfolioSectionsProps, 'locale'>) {
  const { messages } = useTranslation();
  const t = messages.portfolio.sections;
  return (
    <AccordionSection title={t.summary}>
      <Stack spacing={2}>
        <TextField
          label={t.summary}
          value={doc.summary ?? ''}
          onChange={(e) => {
            draft.set('summary', e.target.value);
          }}
          multiline
          rows={4}
          fullWidth
          slotProps={{ htmlInput: { maxLength: 2000 } }}
          data-agent-id="text-field-summary"
        />
        <StringListEditor
          label={messages.skills.title}
          items={doc.summarySkills}
          onChange={draft.bind('summarySkills')}
          suggestions={skillNames}
          restrictToSuggestions={skillCatalogReady}
          data-agent-id="string-list-editor-title"
        />
      </Stack>
    </AccordionSection>
  );
}

const entryCount = (list: readonly unknown[] | undefined) => list?.length ?? 0;

function PortfolioListSections({
  doc,
  draft,
  locale,
}: Pick<PortfolioSectionsProps, 'doc' | 'draft' | 'locale'>) {
  const { messages } = useTranslation();
  const t = messages.portfolio.sections;
  return (
    <>
      <AccordionSection title={t.experience} count={entryCount(doc.experience)}>
        <ExperienceEditor
          value={doc.experience}
          onChange={draft.bind('experience')}
          data-agent-id="experience-editor"
        />
      </AccordionSection>
      <AccordionSection title={t.projects} count={entryCount(doc.projects)}>
        <ProjectEditor
          value={doc.projects}
          onChange={draft.bind('projects')}
          data-agent-id="project-editor"
        />
      </AccordionSection>
      <AccordionSection title={t.languages} count={entryCount(doc.languages)}>
        <PortfolioLanguagesEditor
          value={doc.languages}
          onChange={draft.bind('languages')}
          locale={locale}
          data-agent-id="portfolio-languages-editor"
        />
      </AccordionSection>
    </>
  );
}

function PortfolioSections({
  doc,
  draft,
  locale,
  skillNames,
  skillCatalogReady,
}: PortfolioSectionsProps) {
  const { messages } = useTranslation();
  const t = messages.portfolio.sections;
  return (
    <>
      <AccordionSection title={t.basics} defaultExpanded>
        <BasicsEditor
          value={doc.basics}
          onChange={draft.bind('basics')}
          data-agent-id="basics-editor"
        />
      </AccordionSection>
      <SummarySection
        doc={doc}
        draft={draft}
        skillNames={skillNames}
        skillCatalogReady={skillCatalogReady}
      />
      <PortfolioListSections doc={doc} draft={draft} locale={locale} />
    </>
  );
}

function SkillQueriesAlert({
  skillsQuery,
  groupsQuery,
}: {
  skillsQuery: SkillData['skillsQuery'];
  groupsQuery: SkillData['groupsQuery'];
}) {
  const { messages } = useTranslation();
  if (!skillsQuery.isError && !groupsQuery.isError) {
    return null;
  }
  return (
    <QueryErrorAlert
      error={skillsQuery.error ?? groupsQuery.error}
      subject={messages.skills.title}
      onRetry={() => {
        void skillsQuery.refetch();
        void groupsQuery.refetch();
      }}
    />
  );
}

interface PortfolioEditPanelProps {
  locale: Locale;
  draft: PortfolioDraft;
  skillData: SkillData;
  onSubmit: (e: React.FormEvent) => void;
  isPending: boolean;
  'data-agent-id'?: string | undefined;
}

export function PortfolioEditPanel({
  locale,
  draft,
  skillData,
  onSubmit,
  isPending,
  'data-agent-id': agentId,
}: PortfolioEditPanelProps) {
  const { messages } = useTranslation();
  const { skillsQuery, groupsQuery, skillNames, derivedSkillGroups } =
    skillData;
  return (
    <FormCard
      onSubmit={onSubmit}
      label={messages.portfolio.title}
      data-agent-id={agentId}
    >
      <SkillQueriesAlert skillsQuery={skillsQuery} groupsQuery={groupsQuery} />
      <PortfolioSections
        doc={draft.doc}
        draft={draft}
        locale={locale}
        skillNames={skillNames}
        skillCatalogReady={skillsQuery.data !== undefined}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={isPending || derivedSkillGroups === undefined}
      >
        {isPending ? messages.common.saving : messages.portfolio.save}
      </Button>
      {draft.feedback && (
        <Alert severity={draft.feedback.type}>{draft.feedback.text}</Alert>
      )}
      <UnsavedChangesDialog blocker={draft.blocker} />
    </FormCard>
  );
}

export function TabPanel({
  hidden,
  panelId,
  sx,
  children,
}: {
  hidden: boolean;
  panelId: string;
  sx?: React.ComponentProps<typeof Box>['sx'];
  children: React.ReactNode;
}) {
  return (
    <Box role="tabpanel" aria-labelledby={panelId} hidden={hidden} sx={sx}>
      {children}
    </Box>
  );
}

export function PortfolioPreviewPanel({
  previewDocument,
  previewLabels,
  projectLayoutLabels,
  zoomLabels,
  marginLabels,
  printLabel,
}: {
  previewDocument: ReturnType<typeof toPortfolioPdfDocument>;
  previewLabels: ResumePdfViewerLabels;
  projectLayoutLabels: ResumeProjectLayoutLabels;
  zoomLabels: ResumePdfZoomLabels;
  marginLabels: ResumePdfMarginLabels;
  printLabel: string;
}) {
  return (
    <ResumePdfViewer
      mode="multi-page"
      document={previewDocument}
      labels={previewLabels}
      projectLayoutLabels={projectLayoutLabels}
      zoomLabels={zoomLabels}
      marginLabels={marginLabels}
      printLabel={printLabel}
    />
  );
}
