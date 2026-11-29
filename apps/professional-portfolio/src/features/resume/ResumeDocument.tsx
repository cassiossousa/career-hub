import { ResumePdfViewer } from '@career-hub/ui/components';
import { useMemo } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { usePortfolioLanguages } from '../../services/portfolio/languages';
import {
  buildPortfolioResumePdfLabels,
  type ResumeLanguageLabel,
  toPortfolioResumePdfDocument,
} from '../../services/resume/resumeDocument';
import type { WorkRole } from '../../services/work-experience/workModel';
import type { Project } from '../../types/project';

interface ResumeDocumentProps {
  roles: WorkRole[];
  projects: Project[];
  /** When set, renders a print/PDF button that prints only this document. */
  printLabel?: string | undefined;
}

export default function ResumeDocument({
  roles,
  projects,
  printLabel,
}: ResumeDocumentProps) {
  const { messages: t, locale } = useTranslation();
  const { languages: apiLanguages } = usePortfolioLanguages(locale);
  const languages = useMemo<ResumeLanguageLabel[]>(() => {
    if (apiLanguages.length > 0) {
      return apiLanguages.map((language) => ({
        name: language.name,
        proficiency: language.proficiencyLabel,
      }));
    }
    return [t.resume.languages.portuguese, t.resume.languages.english];
  }, [apiLanguages, t]);
  const document = useMemo(
    () =>
      toPortfolioResumePdfDocument({ roles, projects, languages, messages: t }),
    [roles, projects, languages, t],
  );
  const labels = useMemo(() => buildPortfolioResumePdfLabels(t), [t]);

  return (
    <ResumePdfViewer
      document={document}
      labels={labels}
      printLabel={printLabel}
      pageSx={{
        mx: 'auto',
        maxWidth: 768,
        p: 4,
        '@media print': { p: '14mm', maxWidth: 'none', m: 0 },
      }}
    />
  );
}
