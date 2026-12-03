import type { ResumePdfViewerLabels } from '@career-hub/ui/components';
import { PagedResumePdfViewer } from '@career-hub/ui/components';
import { Box, Tab, Tabs } from '@mui/material';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { saveFeedbackOptions } from '../../app/saveFeedback';
import { useDocumentDraft } from '../../app/useDocumentDraft';
import { useTranslation } from '../../i18n/Provider';
import { useUpsertPortfolio } from '../../services/api/portfolio';
import { toPortfolioPdfDocument } from '../../services/resumePreview';
import type { PortfolioContent } from '../../services/types/portfolio';
import type { SkillGroupLabels } from '../../services/types/skills';
import type { Locale } from '../../types/locale';
import {
  type PortfolioDraft,
  PortfolioEditPanel,
} from './PortfolioFormSections';
import { type SkillData, usePortfolioSkillData } from './portfolioSkillData';

interface PortfolioFormProps {
  locale: Locale;
  initial: PortfolioContent;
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
