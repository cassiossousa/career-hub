import type { ResumePdfViewerLabels } from '@career-hub/ui/components';
import { errorMessage } from '@career-hub/ui/components';
import { Box, Tab, Tabs } from '@mui/material';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDocumentDraft } from '../../app/useDocumentDraft';
import { useTranslation } from '../../i18n/Provider';
import { useUpsertPortfolio } from '../../services/api/portfolio';
import { toPortfolioPdfDocument } from '../../services/resumePreview';
import type {
  Portfolio,
  PortfolioContent,
} from '../../services/types/portfolio';
import type { Locale } from '../../types/locale';
import {
  type PortfolioDraft,
  PortfolioEditPanel,
  PortfolioPreviewPanel,
  TabPanel,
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
  locale: Locale,
  groupLabels: SkillData['groupLabels'],
) {
  const { messages } = useTranslation();
  const resumeMessages = messages.resumes;
  const previewDocument = useMemo(
    () =>
      toPortfolioPdfDocument(doc, locale, {
        presentLabel: resumeMessages.experience.present,
        linkKindLabels: resumeMessages.basics.linkKinds,
        skillGroupLabels: groupLabels,
      }),
    [doc, locale, resumeMessages, groupLabels],
  );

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
  return {
    previewDocument,
    previewLabels,
    projectLayoutLabels: resumeMessages.preview.projectLayout,
    outputModeLabels: resumeMessages.preview.outputMode,
    zoomLabels: resumeMessages.preview.zoom,
    marginLabels: resumeMessages.preview.margins,
  };
}

function savedDocument(
  doc: PortfolioContent,
  portfolio: Portfolio,
  locale: Locale,
): PortfolioContent {
  const groups = portfolio.documents[locale]?.skillGroups;
  return groups === undefined ? doc : { ...doc, skillGroups: groups };
}

function usePortfolioSubmit(
  doc: PortfolioContent,
  locale: Locale,
  draft: PortfolioDraft,
) {
  const { messages } = useTranslation();
  const { mutate: upsertPortfolio, isPending } = useUpsertPortfolio();
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    draft.setFeedback(null);
    upsertPortfolio(
      { locale, ...doc },
      {
        onSuccess: (portfolio) => {
          // The API re-derives skillGroups on read; adopt them so the preview
          // reflects the saved text instead of the pre-edit derivation.
          const saved = savedDocument(doc, portfolio, locale);
          draft.setDoc(saved);
          draft.setBaseline(saved);
          draft.setFeedback({ type: 'success', text: messages.common.saved });
        },
        onError: (error: unknown) => {
          draft.setFeedback({ type: 'error', text: errorMessage(error) });
        },
      },
    );
  };
  return { handleSubmit, isPending };
}

function usePortfolioFormState(locale: Locale, initial: PortfolioContent) {
  const draft = useDocumentDraft(initial, true, true);
  const skillData = usePortfolioSkillData();
  const { activeTab, handleTabChange } = usePreviewTab();
  const {
    previewDocument,
    previewLabels,
    projectLayoutLabels,
    outputModeLabels,
    zoomLabels,
    marginLabels,
  } = usePortfolioPreview(draft.doc, locale, skillData.groupLabels);
  const { handleSubmit, isPending } = usePortfolioSubmit(
    draft.doc,
    locale,
    draft,
  );
  return {
    draft,
    skillData,
    activeTab,
    handleTabChange,
    preview: {
      previewDocument,
      previewLabels,
      projectLayoutLabels,
      outputModeLabels,
      zoomLabels,
      marginLabels,
    },
    handleSubmit,
    isPending,
  };
}

function PortfolioTabs({
  activeTab,
  onChange,
  'data-agent-id': agentId,
}: {
  activeTab: number;
  onChange: (event: React.SyntheticEvent, value: number) => void;
  'data-agent-id'?: string | undefined;
}) {
  const { messages } = useTranslation();
  return (
    <Tabs
      value={activeTab}
      onChange={onChange}
      aria-label={messages.portfolio.title}
      data-agent-id={agentId}
    >
      <Tab id="portfolio-tab-edit" label={messages.common.edit} />
      <Tab id="portfolio-tab-preview" label={messages.resumes.preview.title} />
    </Tabs>
  );
}

function PortfolioPreviewTab({
  hidden,
  preview,
  printLabel,
}: {
  hidden: boolean;
  preview: Omit<Parameters<typeof PortfolioPreviewPanel>[0], 'printLabel'>;
  printLabel: string;
}) {
  return (
    <TabPanel
      hidden={hidden}
      panelId="portfolio-tab-preview"
      sx={{ pt: 2, width: '100%', maxWidth: 840, mx: 'auto' }}
    >
      <PortfolioPreviewPanel {...preview} printLabel={printLabel} />
    </TabPanel>
  );
}

export function PortfolioForm({ locale, initial }: PortfolioFormProps) {
  const { messages } = useTranslation();
  const {
    draft,
    skillData,
    activeTab,
    handleTabChange,
    preview,
    handleSubmit,
    isPending,
  } = usePortfolioFormState(locale, initial);
  const resumeMessages = messages.resumes;

  return (
    <Box>
      <PortfolioTabs
        activeTab={activeTab}
        onChange={handleTabChange}
        data-agent-id="portfolio-tabs"
      />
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
          data-agent-id="portfolio-edit-panel"
        />
      </TabPanel>
      <PortfolioPreviewTab
        hidden={activeTab !== 1}
        preview={preview}
        printLabel={resumeMessages.preview.downloadPdf}
      />
    </Box>
  );
}
