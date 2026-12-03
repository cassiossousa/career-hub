import type { ResumePdfViewerLabels } from '@career-hub/ui/components';
import { PagedResumePdfViewer } from '@career-hub/ui/components';
import { Alert, Box, Button, Stack, Tab, Tabs, TextField } from '@mui/material';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { saveFeedbackOptions } from '../../app/saveFeedback';
import { useDocumentDraft } from '../../app/useDocumentDraft';
import { AccordionSection } from '../../components/AccordionSection/AccordionSection';
import { QueryErrorAlert } from '../../components/AsyncStatus/AsyncStatus';
import {
  BasicsEditor,
  ExperienceEditor,
  PortfolioLanguagesEditor,
  ProjectEditor,
  StringListEditor,
} from '../../components/EntryEditors/EntryEditors';
import { FormCard } from '../../components/FormCard/FormCard';
import { UnsavedChangesDialog } from '../../components/UnsavedChangesDialog/UnsavedChangesDialog';
import { useTranslation } from '../../i18n/Provider';
import { useUpsertPortfolio } from '../../services/api/portfolio';
import {
  useSkillGroupLabels,
  useSkillGroups,
  useSkills,
} from '../../services/api/skills';
import { toPortfolioPdfDocument } from '../../services/resumePreview';
import { derivePortfolioSkillGroups } from '../../services/skills';
import type { PortfolioContent } from '../../services/types/portfolio';
import type { SkillGroupLabels } from '../../services/types/skills';
import type { Locale } from '../../types/i18n';

interface PortfolioFormProps {
  locale: Locale;
  initial: PortfolioContent;
}

type PortfolioDraft = ReturnType<typeof useDocumentDraft<PortfolioContent>>;
type SkillData = ReturnType<typeof usePortfolioSkillData>;

function usePortfolioSkillData(doc: PortfolioContent) {
  const skillsQuery = useSkills();
  const groupsQuery = useSkillGroups();
  const groupLabelsQuery = useSkillGroupLabels();
  const skillCatalog = skillsQuery.data?.skills;
  const skillNames = useMemo<readonly string[]>(
    () => skillCatalog?.map((skill) => skill.name) ?? [],
    [skillCatalog],
  );
  const groupOrder = groupsQuery.data?.groups.map((group) => group.name);
  const derivedSkillGroups = useMemo(
    () =>
      skillCatalog === undefined || groupOrder === undefined
        ? undefined
        : derivePortfolioSkillGroups(doc, skillCatalog, groupOrder),
    [doc, skillCatalog, groupOrder],
  );
  return {
    skillsQuery,
    groupsQuery,
    groupLabelsQuery,
    skillNames,
    derivedSkillGroups,
  };
}

function usePreviewTab() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('view') === 'preview' ? 1 : 0;
  const handleTabChange = (_event: React.SyntheticEvent, value: number) => {
    // Preserve sibling params (?locale=) when toggling the preview tab.
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === 1) {
        next.set('view', 'preview');
      } else {
        next.delete('view');
      }
      return next;
    });
  };
  return { activeTab, handleTabChange };
}

function usePortfolioPreview(
  doc: PortfolioContent,
  derivedSkillGroups: SkillData['derivedSkillGroups'],
  locale: Locale,
  groupLabels: readonly SkillGroupLabels[],
) {
  const { messages } = useTranslation();
  const resumeMessages = messages.resumes;
  const previewDocument = useMemo(() => {
    const content =
      derivedSkillGroups === undefined
        ? doc
        : { ...doc, skillGroups: derivedSkillGroups };
    return toPortfolioPdfDocument(content, locale, {
      presentLabel: resumeMessages.experience.present,
      linkKindLabels: resumeMessages.basics.linkKinds,
      skillGroupLabels: groupLabels,
    });
  }, [doc, derivedSkillGroups, locale, resumeMessages, groupLabels]);

  const previewLabels: ResumePdfViewerLabels = {
    summary: resumeMessages.sections.summary,
    experience: resumeMessages.sections.experience,
    projects: resumeMessages.sections.projects,
    skillGroups: resumeMessages.sections.skillGroups,
    education: resumeMessages.sections.education,
    certifications: resumeMessages.sections.certifications,
    languages: resumeMessages.sections.languages,
    repository: resumeMessages.preview.repository,
    demo: resumeMessages.preview.demo,
  };
  return { previewDocument, previewLabels };
}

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
        />
        <StringListEditor
          label={messages.skills.title}
          items={doc.summarySkills}
          onChange={draft.bind('summarySkills')}
          suggestions={skillNames}
          restrictToSuggestions={skillCatalogReady}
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
        />
      </AccordionSection>
      <AccordionSection title={t.projects} count={entryCount(doc.projects)}>
        <ProjectEditor value={doc.projects} onChange={draft.bind('projects')} />
      </AccordionSection>
      <AccordionSection title={t.languages} count={entryCount(doc.languages)}>
        <PortfolioLanguagesEditor
          value={doc.languages}
          onChange={draft.bind('languages')}
          locale={locale}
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
        <BasicsEditor value={doc.basics} onChange={draft.bind('basics')} />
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
}

function PortfolioEditPanel({
  locale,
  draft,
  skillData,
  onSubmit,
  isPending,
}: PortfolioEditPanelProps) {
  const { messages } = useTranslation();
  const { skillsQuery, groupsQuery, skillNames, derivedSkillGroups } =
    skillData;
  return (
    <FormCard onSubmit={onSubmit}>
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

function PortfolioPreviewPanel({
  previewDocument,
  previewLabels,
  printLabel,
}: {
  previewDocument: ReturnType<typeof toPortfolioPdfDocument>;
  previewLabels: ResumePdfViewerLabels;
  printLabel: string;
}) {
  return (
    <PagedResumePdfViewer
      document={previewDocument}
      labels={previewLabels}
      printLabel={printLabel}
    />
  );
}

function usePortfolioSubmit(
  doc: PortfolioContent,
  derivedSkillGroups: SkillData['derivedSkillGroups'],
  locale: Locale,
  draft: PortfolioDraft,
) {
  const { messages } = useTranslation();
  const { mutate: upsertPortfolio, isPending } = useUpsertPortfolio();
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    draft.setFeedback(null);
    if (derivedSkillGroups === undefined) {
      draft.setFeedback({ type: 'error', text: messages.common.error });
      return;
    }
    upsertPortfolio(
      { locale, ...doc, skillGroups: derivedSkillGroups },
      saveFeedbackOptions({
        savedText: messages.common.saved,
        setFeedback: draft.setFeedback,
        onSaved: () => {
          draft.setBaseline(doc);
        },
      }),
    );
  };
  return { handleSubmit, isPending };
}

function TabPanel({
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

function PortfolioTabs({
  activeTab,
  onChange,
}: {
  activeTab: number;
  onChange: (event: React.SyntheticEvent, value: number) => void;
}) {
  const { messages } = useTranslation();
  return (
    <Tabs
      value={activeTab}
      onChange={onChange}
      aria-label={messages.portfolio.title}
    >
      <Tab id="portfolio-tab-edit" label={messages.common.edit} />
      <Tab id="portfolio-tab-preview" label={messages.resumes.preview.title} />
    </Tabs>
  );
}

function PortfolioPreviewTab({
  hidden,
  previewDocument,
  previewLabels,
  printLabel,
}: {
  hidden: boolean;
  previewDocument: Parameters<
    typeof PortfolioPreviewPanel
  >[0]['previewDocument'];
  previewLabels: Parameters<typeof PortfolioPreviewPanel>[0]['previewLabels'];
  printLabel: string;
}) {
  return (
    <TabPanel
      hidden={hidden}
      panelId="portfolio-tab-preview"
      sx={{ pt: 2, width: '100%', maxWidth: 840, mx: 'auto' }}
    >
      <PortfolioPreviewPanel
        previewDocument={previewDocument}
        previewLabels={previewLabels}
        printLabel={printLabel}
      />
    </TabPanel>
  );
}

export function PortfolioForm({ locale, initial }: PortfolioFormProps) {
  const { messages } = useTranslation();
  const draft = useDocumentDraft(initial, true, true);
  const skillData = usePortfolioSkillData(draft.doc);
  const { activeTab, handleTabChange } = usePreviewTab();
  const { previewDocument, previewLabels } = usePortfolioPreview(
    draft.doc,
    skillData.derivedSkillGroups,
    locale,
    skillData.groupLabelsQuery.data?.groups ?? [],
  );
  const { handleSubmit, isPending } = usePortfolioSubmit(
    draft.doc,
    skillData.derivedSkillGroups,
    locale,
    draft,
  );
  const resumeMessages = messages.resumes;

  return (
    <Box>
      <PortfolioTabs activeTab={activeTab} onChange={handleTabChange} />
      <TabPanel
        hidden={activeTab !== 0}
        panelId="portfolio-tab-edit"
        sx={{ pt: 2 }}
      >
        <PortfolioEditPanel
          locale={locale}
          draft={draft}
          skillData={skillData}
          onSubmit={handleSubmit}
          isPending={isPending}
        />
      </TabPanel>
      <PortfolioPreviewTab
        hidden={activeTab !== 1}
        previewDocument={previewDocument}
        previewLabels={previewLabels}
        printLabel={resumeMessages.preview.downloadPdf}
      />
    </Box>
  );
}
