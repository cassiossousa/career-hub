import { Box, GlobalStyles, Paper, Stack } from '@mui/material';
import {
  Fragment,
  type ReactNode,
  type RefObject,
  useCallback,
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
import { packPageUnits } from './pagination';
import {
  buildResumePdfBlocks,
  type ResumePdfDocumentBlock,
  type ResumePdfDocumentBlocks,
} from './ResumePdfBlocks';
import type {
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
const PAGE_WIDTH_PX = (210 * 96) / 25.4;

const pagedPrintGlobalStyles = {
  '@page': { size: 'A4', margin: '0' },
} as const;

const pagedMeasureBoxSx = {
  visibility: 'hidden',
  height: 0,
  overflow: 'hidden',
  // No maxWidth: measurement must always run at true A4 width. Letting the
  // probe shrink to the viewport reflows text taller and over-paginates.
  width: PAGE_WIDTH_SX,
  p: PAGE_PADDING_SX,
  boxSizing: 'border-box',
  fontFamily: 'system-ui, sans-serif',
  fontSize: 13,
  lineHeight: 1.5,
} as const;

const pagedProbeBoxSx = {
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

function MeasuringPass({
  blocks,
  measureRef,
  probeRef,
}: {
  blocks: ResumePdfDocumentBlock[];
  measureRef: RefObject<HTMLDivElement>;
  probeRef: RefObject<HTMLDivElement>;
}) {
  return (
    <>
      <GlobalStyles styles={pagedPrintGlobalStyles} />
      <Box ref={probeRef} aria-hidden data-pdf-probe sx={pagedProbeBoxSx} />
      <Box ref={measureRef} aria-hidden sx={pagedMeasureBoxSx}>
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

/**
 * Scale factor that fits the fixed A4 page width into the available
 * container. Pages always lay out at true 210mm (so measurement, fonts,
 * and pagination match print); `zoom` only shrinks the rendered result.
 * Non-positive widths (hidden or not-yet-laid-out containers) stay at 1.
 */
export function fitScaleForWidth(containerWidthPx: number): number {
  return containerWidthPx > 0
    ? Math.min(1, containerWidthPx / PAGE_WIDTH_PX)
    : 1;
}

function useFitScale() {
  const [scale, setScale] = useState(1);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Callback refs are invoked with the node on mount and null on unmount,
  // so the detach path doubles as the observer/listener teardown.
  const containerRef = useCallback((node: HTMLDivElement | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (!node) return;
    const update = () => {
      setScale(fitScaleForWidth(node.clientWidth));
    };
    update();
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(update);
      observer.observe(node);
      cleanupRef.current = () => {
        observer.disconnect();
      };
      return;
    }
    window.addEventListener('resize', update);
    cleanupRef.current = () => {
      window.removeEventListener('resize', update);
    };
  }, []);

  return { containerRef, scale };
}

function PagedPage({
  pageUnits,
  units,
  sections,
  isLast,
}: {
  pageUnits: number[];
  units: ResumePageUnit[];
  sections: ResumePdfDocumentBlocks['sections'];
  isLast: boolean;
}) {
  return (
    <Paper
      className={RESUME_PRINT_CLASS}
      component="article"
      variant="outlined"
      square
      elevation={0}
      sx={pagedPageSx(isLast)}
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
}: {
  pages: number[][];
  units: ResumePageUnit[];
  sections: ResumePdfDocumentBlocks['sections'];
}) {
  const { containerRef, scale } = useFitScale();
  const lastIndex = pages.length - 1;
  return (
    <>
      <GlobalStyles styles={pagedPrintGlobalStyles} />
      <Box ref={containerRef} sx={{ width: '100%' }}>
        <Box
          data-pdf-pages
          data-pdf-scale={scale}
          sx={{
            width: PAGE_WIDTH_SX,
            mx: 'auto',
            display: 'flex',
            flexDirection: 'column',
            // Mirrors PagedContent's screen/print gap rhythm.
            gap: '24px',
            zoom: scale,
            '@media print': { zoom: 1, gap: 0 },
          }}
        >
          {pages.map((pageUnits, pageIndex) => (
            <PagedPage
              key={`page-${pageUnits[0]}-${pageUnits[pageUnits.length - 1]}`}
              pageUnits={pageUnits}
              units={units}
              sections={sections}
              isLast={pageIndex === lastIndex}
            />
          ))}
        </Box>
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
function usePagedLayout(blocks: ResumePdfDocumentBlock[]) {
  const measureRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{
    forBlocks: ResumePdfDocumentBlock[];
    value: PagedLayout;
  } | null>(null);

  // The measured layout is only valid for the blocks it was computed
  // from; new content falls back to the measuring pass, which re-runs
  // before the next paint.
  const current = layout && layout.forBlocks === blocks ? layout.value : null;

  useLayoutEffect(() => {
    if (current) return;
    const container = measureRef.current;
    const probe = probeRef.current;
    if (!container || !probe) return;
    const units: ResumePageUnit[] = measureUnits(container, blocks);
    setLayout({
      forBlocks: blocks,
      value: { pages: packPageUnits(units, probe.offsetHeight), units },
    });
  }, [current, blocks]);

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
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  projectLayout?: ResumeProjectLayout | undefined;
}) {
  const { blocks, sections } = useMemo(
    () => buildResumePdfBlocks(document, labels, { projectLayout }),
    [document, labels, projectLayout],
  );
  const { measureRef, probeRef, current } = usePagedLayout(blocks);

  if (!current) {
    return (
      <MeasuringPass
        blocks={blocks}
        measureRef={measureRef}
        probeRef={probeRef}
      />
    );
  }

  return (
    <PagedPages
      pages={current.pages}
      units={current.units}
      sections={sections}
    />
  );
}
