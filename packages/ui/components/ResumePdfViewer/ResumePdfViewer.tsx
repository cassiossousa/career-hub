import { Fragment, useMemo } from 'react';
import { PdfViewer, type PdfViewerProps } from '../PdfViewer';
import { buildResumePdfBlocks } from './ResumePdfBlocks';
import type { ResumePdfDocument, ResumePdfViewerLabels } from './types';

export interface ResumePdfViewerProps {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  /** When set, renders a print/PDF button above the page. */
  printLabel?: string | undefined;
  /** Extra styles merged into the paper chrome. */
  pageSx?: PdfViewerProps['pageSx'];
}

/**
 * Renders a presentation-ready resume document as one continuous
 * print-styled page. Purely presentational: callers map their domain
 * document into `ResumePdfDocument` first. For measured fixed-A4 pages use
 * `PagedResumePdfViewer`.
 */
export function ResumePdfViewer({
  document,
  labels,
  printLabel,
  pageSx,
}: ResumePdfViewerProps) {
  const blocks = useMemo(
    () => buildResumePdfBlocks(document, labels),
    [document, labels],
  );
  return (
    <PdfViewer printLabel={printLabel} pageSx={pageSx}>
      {blocks.blocks.map((block) => (
        <Fragment key={block.key}>{block.node}</Fragment>
      ))}
    </PdfViewer>
  );
}
