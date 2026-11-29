import { PdfViewer } from '../PdfViewer';
import { PagedResume } from './PagedResume';
import type { ResumePdfDocument, ResumePdfViewerLabels } from './types';

export interface PagedResumePdfViewerProps {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  /** When set, renders a print/PDF button above the pages. */
  printLabel?: string | undefined;
}

/** Renders the resume as measured fixed A4 pages. */
export function PagedResumePdfViewer({
  document,
  labels,
  printLabel,
}: PagedResumePdfViewerProps) {
  return (
    <PdfViewer
      printLabel={printLabel}
      pagedContent={<PagedResume document={document} labels={labels} />}
    />
  );
}
