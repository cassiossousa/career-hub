import { Box, GlobalStyles, Stack } from '@mui/material';
import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  PagedPages,
  pagedMeasureBoxSx,
  pagedPrintGlobalStyles,
  pagedProbeBoxSx,
} from './PagedPages';
import {
  measureUnits,
  type PagedLayout,
  type ResumePageUnit,
} from './pagedLayout';
import { packPageUnits } from './pagination';
import {
  buildResumePdfBlocks,
  type ResumePdfDocumentBlock,
} from './ResumePdfBlocks';
import type { ResumePdfDocument, ResumePdfViewerLabels } from './types';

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
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
}) {
  const { blocks, sections } = useMemo(
    () => buildResumePdfBlocks(document, labels),
    [document, labels],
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
