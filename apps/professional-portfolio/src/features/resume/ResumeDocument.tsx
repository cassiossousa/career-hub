import { ResumePdfViewer } from '@career-hub/ui/components';
import { useMemo } from 'react';
import { useTranslation } from '../../i18n/Provider';
import type { WorkRole } from '../../services/portfolio/siteMappers';
import {
  buildPortfolioResumePdfLabels,
  toPortfolioResumePdfDocument,
} from '../../services/resume/resumeDocument';
import type { GithubProject, SiteDocument } from '../../types/portfolioSite';

interface ResumeDocumentProps {
  document: SiteDocument;
  roles: WorkRole[];
  projects: GithubProject[];
  /** When set, renders a print/PDF button that prints only this document. */
  printLabel?: string | undefined;
}

export function ResumeDocument({
  document,
  roles,
  projects,
  printLabel,
}: ResumeDocumentProps) {
  const { messages: t } = useTranslation();
  const pdfDocument = useMemo(
    () =>
      toPortfolioResumePdfDocument({ document, roles, projects, messages: t }),
    [document, roles, projects, t],
  );
  const labels = useMemo(() => buildPortfolioResumePdfLabels(t), [t]);

  return (
    <ResumePdfViewer
      document={pdfDocument}
      labels={labels}
      printLabel={printLabel}
      projectLayoutLabels={t.resume.projectLayout}
      pageSx={{
        mx: 'auto',
        maxWidth: 768,
        p: 4,
        '@media print': { p: '14mm', maxWidth: 'none', m: 0 },
      }}
    />
  );
}
