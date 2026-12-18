import { Box, GlobalStyles, Paper, Stack } from '@mui/material';
import {
  Fragment,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { RESUME_PRINT_CLASS } from '../printPage';
import {
  type Chunk,
  chunksForPage,
  measureUnits,
  type PagedLayout,
  type ResumePageUnit,
} from './pagedLayout';
import {
  defaultMarginsForMode,
  effectiveMargins,
  type PageMargins,
  pageWidthMm,
} from './pageMargins';
import { packPageUnits } from './pagination';
import {
  buildResumePdfBlocks,
  type ResumePdfDocumentBlock,
  type ResumePdfDocumentBlocks,
} from './ResumePdfBlocks';
import type {
  ResumeOutputMode,
  ResumePdfDocument,
  ResumePdfViewerLabels,
  ResumeProjectLayout,
} from './types';

/** A4 at 96dpi: 210x297mm; 14mm padding leaves a 269mm content area. */
const PAGE_WIDTH_SX = '210mm';
const PAGE_MIN_HEIGHT_SX = '297mm';
const PAGE_PADDING_SX = '14mm';
const PAGE_CONTENT_HEIGHT_SX = '269mm';
/** 210mm expressed in CSS px at 96dpi - the unzoomed page layout width. */
export const RESUME_PAGE_WIDTH_PX = (210 * 96) / 25.4;

const pagedPrintGlobalStyles = {
  '@page': { size: 'A4', margin: '0' },
} as const;

function pagedMeasureBoxSx(margins: PageMargins) {
  return {
    visibility: 'hidden',
    height: 0,
    overflow: 'hidden',
    // No maxWidth: measurement must always run at true A4 width. Letting the
    // probe shrink to the viewport reflows text taller and over-paginates.
    width: PAGE_WIDTH_SX,
    pt: PAGE_PADDING_SX,
    pb: PAGE_PADDING_SX,
    pl: `${margins.leftMm}mm`,
    pr: `${margins.rightMm}mm`,
    boxSizing: 'border-box',
    fontFamily: 'system-ui, sans-serif',
    fontSize: 13,
    lineHeight: 1.5,
  } as const;
}

const pagedProbeBoxSx = {
  height: PAGE_CONTENT_HEIGHT_SX,
  visibility: 'hidden',
  position: 'absolute',
  pointerEvents: 'none',
} as const;

function pagedPageSx(isLast: boolean, margins: PageMargins) {
  return {
    boxSizing: 'border-box',
    fontFamily: 'system-ui, sans-serif',
    fontSize: 13,
    lineHeight: 1.5,
    width: PAGE_WIDTH_SX,
    maxWidth: '100%',
    minHeight: PAGE_MIN_HEIGHT_SX,
    // Lateral margins are real padding so print keeps the ruler's values;
    // vertical padding stays at the A4 default.
    pt: PAGE_PADDING_SX,
    pb: PAGE_PADDING_SX,
    pl: `${margins.leftMm}mm`,
    pr: `${margins.rightMm}mm`,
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

function MeasuringPass({
  blocks,
  measureRef,
  probeRef,
  margins,
}: {
  blocks: ResumePdfDocumentBlock[];
  measureRef: RefObject<HTMLDivElement>;
  probeRef: RefObject<HTMLDivElement>;
  margins: PageMargins;
}) {
  return (
    <>
      <GlobalStyles styles={pagedPrintGlobalStyles} />
      <Box ref={probeRef} aria-hidden data-pdf-probe sx={pagedProbeBoxSx} />
      <Box ref={measureRef} aria-hidden sx={pagedMeasureBoxSx(margins)}>
        <Stack spacing={3}>
          {blocks.map((block) => (
            <div key={block.key} data-pdf-block={block.key}>
              {block.node}
            </div>
          ))}
        </Stack>
      </Box>
    </>
  );
}

// chunksForPage only emits section chunks with every field set; block
// chunks carry none of them, so the optionality on Chunk is per-kind.
type SectionChunk = Chunk & {
  section: number;
  start: number;
  count: number;
  titled: boolean;
};

function isSectionChunk(chunk: Chunk): chunk is SectionChunk {
  return chunk.type === 'section';
}

function renderSectionChunk(
  chunk: SectionChunk,
  sections: ResumePdfDocumentBlocks['sections'],
): ReactNode {
  const section = sections[chunk.section];
  return (
    <Fragment key={chunk.key}>
      {section?.renderSlice(chunk.start, chunk.count, !chunk.titled)}
    </Fragment>
  );
}

function renderChunk(
  chunk: Chunk,
  sections: ResumePdfDocumentBlocks['sections'],
): ReactNode {
  if (isSectionChunk(chunk)) {
    return renderSectionChunk(chunk, sections);
  }
  return <Fragment key={chunk.key}>{chunk.node}</Fragment>;
}

function PagedPage({
  pageUnits,
  units,
  sections,
  isLast,
  margins,
}: {
  pageUnits: number[];
  units: ResumePageUnit[];
  sections: ResumePdfDocumentBlocks['sections'];
  isLast: boolean;
  margins: PageMargins;
}) {
  return (
    <Paper
      className={RESUME_PRINT_CLASS}
      component="article"
      variant="outlined"
      square
      elevation={0}
      data-last-page={isLast || undefined}
      sx={pagedPageSx(isLast, margins)}
    >
      <Stack spacing={3}>
        {chunksForPage(pageUnits, units).map((chunk) =>
          renderChunk(chunk, sections),
        )}
      </Stack>
    </Paper>
  );
}

function PagedPages({
  pages,
  units,
  sections,
  margins,
}: {
  pages: number[][];
  units: ResumePageUnit[];
  sections: ResumePdfDocumentBlocks['sections'];
  margins: PageMargins;
}) {
  const lastIndex = pages.length - 1;
  return (
    <>
      <GlobalStyles styles={pagedPrintGlobalStyles} />
      {/* Natural 210mm width; ViewerChrome's zoom surface owns fit/manual
          scaling and the scroll container. */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          // Mirrors PagedContent's screen/print gap rhythm.
          gap: '24px',
          '@media print': { gap: 0 },
        }}
      >
        {pages.map((pageUnits, pageIndex) => (
          <PagedPage
            key={`page-${pageUnits[0]}-${pageUnits[pageUnits.length - 1]}`}
            pageUnits={pageUnits}
            units={units}
            sections={sections}
            isLast={pageIndex === lastIndex}
            margins={margins}
          />
        ))}
      </Box>
    </>
  );
}

/**
 * Renders the resume as fixed A4 pages. A hidden measuring pass captures
 * every block/entry height, `packPageUnits` distributes them across pages,
 * and each page re-renders only its slice - section continuations use the
 * `bare` variant so titles never repeat.
 */
function usePagedLayout(
  blocks: ResumePdfDocumentBlock[],
  margins: PageMargins,
) {
  const measureRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{
    forBlocks: ResumePdfDocumentBlock[];
    forMargins: PageMargins;
    value: PagedLayout;
  } | null>(null);

  // The measured layout is only valid for the blocks AND margins it was
  // computed from; margin changes reflow content width, so they force a
  // re-measure before the next paint.
  const current =
    layout && layout.forBlocks === blocks && layout.forMargins === margins
      ? layout.value
      : null;

  useLayoutEffect(() => {
    if (current) return;
    const container = measureRef.current;
    const probe = probeRef.current;
    if (!container || !probe) return;
    const units: ResumePageUnit[] = measureUnits(container, blocks);
    setLayout({
      forBlocks: blocks,
      forMargins: margins,
      value: { pages: packPageUnits(units, probe.offsetHeight), units },
    });
  }, [current, blocks, margins]);

  useEffect(() => {
    const onResize = () => {
      setLayout(null);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return { measureRef, probeRef, current };
}

export function PagedResume({
  document,
  labels,
  projectLayout,
  outputMode,
  margins,
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  projectLayout?: ResumeProjectLayout | undefined;
  /** Output mode; 'print' swaps anchors for plain URLs and drops project links. */
  outputMode?: ResumeOutputMode | undefined;
  /** Lateral page margins in mm; defaults to the A4 14mm padding. */
  margins?: PageMargins | undefined;
}) {
  const { blocks, sections } = useMemo(
    () => buildResumePdfBlocks(document, labels, { projectLayout, outputMode }),
    [document, labels, projectLayout, outputMode],
  );
  // Memoized so the layout cache's identity check stays stable across
  // unrelated re-renders; effectiveMargins returns a fresh object.
  const pageMargins = useMemo(
    () =>
      margins
        ? effectiveMargins(margins, pageWidthMm('multi-page', 0))
        : defaultMarginsForMode('multi-page'),
    [margins],
  );
  const { measureRef, probeRef, current } = usePagedLayout(blocks, pageMargins);

  if (!current) {
    return (
      <MeasuringPass
        blocks={blocks}
        measureRef={measureRef}
        probeRef={probeRef}
        margins={pageMargins}
      />
    );
  }

  return (
    <PagedPages
      pages={current.pages}
      units={current.units}
      sections={sections}
      margins={pageMargins}
    />
  );
}
