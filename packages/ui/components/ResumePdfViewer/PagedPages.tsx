import { GlobalStyles, Paper, Stack } from '@mui/material';
import { Fragment, type ReactNode } from 'react';
import { RESUME_PRINT_CLASS } from '../printPage';
import { type Chunk, chunksForPage, type ResumePageUnit } from './pagedLayout';
import type { ResumePdfDocumentBlocks } from './ResumePdfBlocks';

/** A4 at 96dpi: 210x297mm; 14mm padding leaves a 269mm content area. */
const PAGE_WIDTH_SX = '210mm';
const PAGE_MIN_HEIGHT_SX = '297mm';
const PAGE_PADDING_SX = '14mm';
const PAGE_CONTENT_HEIGHT_SX = '269mm';

export const pagedPrintGlobalStyles = {
  '@page': { size: 'A4', margin: '0' },
} as const;

export const pagedMeasureBoxSx = {
  visibility: 'hidden',
  height: 0,
  overflow: 'hidden',
  width: PAGE_WIDTH_SX,
  maxWidth: '100%',
  p: PAGE_PADDING_SX,
  boxSizing: 'border-box',
  fontFamily: 'system-ui, sans-serif',
  fontSize: 13,
  lineHeight: 1.5,
} as const;

export const pagedProbeBoxSx = {
  height: PAGE_CONTENT_HEIGHT_SX,
  visibility: 'hidden',
  position: 'absolute',
  pointerEvents: 'none',
} as const;

function pagedPageSx(isLast: boolean) {
  return {
    boxSizing: 'border-box',
    fontFamily: 'system-ui, sans-serif',
    fontSize: 13,
    lineHeight: 1.5,
    width: PAGE_WIDTH_SX,
    maxWidth: '100%',
    minHeight: PAGE_MIN_HEIGHT_SX,
    p: PAGE_PADDING_SX,
    '@media print': {
      width: PAGE_WIDTH_SX,
      maxWidth: 'none',
      height: PAGE_MIN_HEIGHT_SX,
      minHeight: 0,
      m: 0,
      border: 0,
      boxShadow: 'none',
      pageBreakAfter: isLast ? 'auto' : 'always',
      breakInside: 'avoid',
      WebkitBoxDecorationBreak: 'clone',
      boxDecorationBreak: 'clone',
    },
  } as const;
}

function renderSectionChunk(
  chunk: Chunk,
  sections: ResumePdfDocumentBlocks['sections'],
): ReactNode {
  const section = sections[chunk.section ?? -1];
  return (
    <Fragment key={chunk.key}>
      {section?.renderSlice(
        chunk.start ?? 0,
        chunk.count ?? 0,
        !(chunk.titled ?? false),
      )}
    </Fragment>
  );
}

function renderChunk(
  chunk: Chunk,
  sections: ResumePdfDocumentBlocks['sections'],
): ReactNode {
  if (chunk.type === 'block') {
    return <Fragment key={chunk.key}>{chunk.node}</Fragment>;
  }
  return renderSectionChunk(chunk, sections);
}

export function PagedPages({
  pages,
  units,
  sections,
}: {
  pages: number[][];
  units: ResumePageUnit[];
  sections: ResumePdfDocumentBlocks['sections'];
}) {
  const lastIndex = pages.length - 1;
  return (
    <>
      <GlobalStyles styles={pagedPrintGlobalStyles} />
      {pages.map((pageUnits, pageIndex) => (
        <Paper
          key={`page-${pageUnits[0]}-${pageUnits[pageUnits.length - 1]}`}
          className={RESUME_PRINT_CLASS}
          component="article"
          variant="outlined"
          square
          elevation={0}
          sx={pagedPageSx(pageIndex === lastIndex)}
        >
          <Stack spacing={3}>
            {chunksForPage(pageUnits, units).map((chunk) =>
              renderChunk(chunk, sections),
            )}
          </Stack>
        </Paper>
      ))}
    </>
  );
}
