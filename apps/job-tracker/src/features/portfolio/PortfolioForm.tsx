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
import type { Locale } from '../../types/i18n';

interface PortfolioFormProps {
  locale: Locale;
  initial: PortfolioContent;
}

export function PortfolioForm({ locale, initial }: PortfolioFormProps) {
  const { messages } = useTranslation();
  const { mutate: upsertPortfolio, isPending } = useUpsertPortfolio();
  const [searchParams, setSearchParams] = useSearchParams();
  const { doc, setBaseline, feedback, setFeedback, blocker, bind, set } =
    useDocumentDraft(initial, true, true);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (derivedSkillGroups === undefined) {
      setFeedback({ type: 'error', text: messages.common.error });
      return;
    }
    upsertPortfolio(
      { locale, ...doc, skillGroups: derivedSkillGroups },
      saveFeedbackOptions({
        savedText: messages.common.saved,
        setFeedback,
        onSaved: () => {
          setBaseline(doc);
        },
      }),
    );
  };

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

  const t = messages.portfolio.sections;
  const resumeMessages = messages.resumes;

  const previewDocument = useMemo(() => {
    const content =
      derivedSkillGroups === undefined
        ? doc
        : { ...doc, skillGroups: derivedSkillGroups };
    return toPortfolioPdfDocument(content, locale, {
      presentLabel: resumeMessages.experience.present,
      linkKindLabels: resumeMessages.basics.linkKinds,
      skillGroupLabels: groupLabelsQuery.data?.groups ?? [],
    });
  }, [doc, derivedSkillGroups, locale, resumeMessages, groupLabelsQuery.data]);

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

  return (
    <Box>
      <Tabs
        value={activeTab}
        onChange={handleTabChange}
        aria-label={messages.portfolio.title}
      >
        <Tab id="portfolio-tab-edit" label={messages.common.edit} />
        <Tab id="portfolio-tab-preview" label={resumeMessages.preview.title} />
      </Tabs>
      <Box
        role="tabpanel"
        aria-labelledby="portfolio-tab-edit"
        hidden={activeTab !== 0}
        sx={{ pt: 2 }}
      >
        <FormCard onSubmit={handleSubmit}>
          {(skillsQuery.isError || groupsQuery.isError) && (
            <QueryErrorAlert
              error={skillsQuery.error ?? groupsQuery.error}
              subject={messages.skills.title}
              onRetry={() => {
                void skillsQuery.refetch();
                void groupsQuery.refetch();
              }}
            />
          )}
          <AccordionSection title={t.basics} defaultExpanded>
            <BasicsEditor value={doc.basics} onChange={bind('basics')} />
          </AccordionSection>
          <AccordionSection title={t.summary}>
            <Stack spacing={2}>
              <TextField
                label={t.summary}
                value={doc.summary ?? ''}
                onChange={(e) => {
                  set('summary', e.target.value);
                }}
                multiline
                rows={4}
                fullWidth
                slotProps={{ htmlInput: { maxLength: 2000 } }}
              />
              <StringListEditor
                label={messages.skills.title}
                items={doc.summarySkills}
                onChange={bind('summarySkills')}
                suggestions={skillNames}
                restrictToSuggestions={skillCatalog !== undefined}
              />
            </Stack>
          </AccordionSection>
          <AccordionSection
            title={t.experience}
            count={doc.experience?.length ?? 0}
          >
            <ExperienceEditor
              value={doc.experience}
              onChange={bind('experience')}
            />
          </AccordionSection>
          <AccordionSection
            title={t.projects}
            count={doc.projects?.length ?? 0}
          >
            <ProjectEditor value={doc.projects} onChange={bind('projects')} />
          </AccordionSection>
          <AccordionSection
            title={t.languages}
            count={doc.languages?.length ?? 0}
          >
            <PortfolioLanguagesEditor
              value={doc.languages}
              onChange={bind('languages')}
              locale={locale}
            />
          </AccordionSection>
          <Button
            type="submit"
            variant="contained"
            disabled={isPending || derivedSkillGroups === undefined}
          >
            {isPending ? messages.common.saving : messages.portfolio.save}
          </Button>
          {feedback && <Alert severity={feedback.type}>{feedback.text}</Alert>}
          <UnsavedChangesDialog blocker={blocker} />
        </FormCard>
      </Box>
      <Box
        role="tabpanel"
        aria-labelledby="portfolio-tab-preview"
        hidden={activeTab !== 1}
        sx={{ pt: 2, width: '100%', maxWidth: 840, mx: 'auto' }}
      >
        <PagedResumePdfViewer
          document={previewDocument}
          labels={previewLabels}
          printLabel={resumeMessages.preview.downloadPdf}
        />
      </Box>
    </Box>
  );
}
