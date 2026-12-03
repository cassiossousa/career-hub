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
import { type PageUnit, packPageUnits } from './pagination';
import {
  buildResumePdfBlocks,
  type ResumePdfDocumentBlock,
  type ResumePdfDocumentBlocks,
} from './ResumePdfBlocks';
import type {
  ResumePdfBlockKind,
  ResumePdfDocument,
  ResumePdfViewerLabels,
} from './types';

/** A4 at 96dpi: 210×297mm; 14mm padding leaves a 269mm content area. */
const PAGE_WIDTH_SX = '210mm';
const PAGE_MIN_HEIGHT_SX = '297mm';
const PAGE_PADDING_SX = '14mm';
const PAGE_CONTENT_HEIGHT_SX = '269mm';

const pagedPrintGlobalStyles = {
  '@page': { size: 'A4', margin: '0' },
} as const;

const measureBoxSx = {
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

const probeBoxSx = {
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

type ResumePageUnit = PageUnit & { node?: ReactNode | undefined };

interface PagedLayout {
  pages: number[][];
  units: ResumePageUnit[];
}

interface Chunk {
  key: string;
  type: ResumePdfBlockKind;
  node?: ReactNode | undefined;
  section?: number | undefined;
  start?: number | undefined;
  count?: number | undefined;
  titled?: boolean | undefined;
}

interface OpenSectionRun {
  key: string;
  section: number;
  start: number;
  count: number;
  titled: boolean;
}

interface ChunkBuild {
  chunks: Chunk[];
  open: OpenSectionRun | null;
}

function closeOpenRun(build: ChunkBuild): void {
  if (!build.open) return;
  build.chunks.push({
    key: build.open.key,
    type: 'section',
    section: build.open.section,
    start: build.open.start,
    count: build.open.count,
    titled: build.open.titled,
  });
  build.open = null;
}

function placeBlockUnit(
  build: ChunkBuild,
  index: number,
  unit: ResumePageUnit,
) {
  closeOpenRun(build);
  if (unit.node) {
    build.chunks.push({ key: `u${index}`, type: 'block', node: unit.node });
  }
}

function placeEntryUnit(
  build: ChunkBuild,
  index: number,
  unit: ResumePageUnit,
) {
  const open = build.open;
  if (open && open.section === unit.section) {
    open.count += 1;
    return;
  }
  closeOpenRun(build);
  build.open = {
    key: `u${index}`,
    section: unit.section ?? -1,
    start: unit.entry ?? 0,
    count: 1,
    titled: false,
  };
}

function placeHeadUnit(build: ChunkBuild, index: number, unit: ResumePageUnit) {
  closeOpenRun(build);
  build.open = {
    key: `u${index}`,
    section: unit.section ?? -1,
    start: 0,
    count: 0,
    titled: true,
  };
}

function placeUnit(build: ChunkBuild, index: number, unit: ResumePageUnit) {
  if (unit.kind === 'block') {
    placeBlockUnit(build, index, unit);
    return;
  }
  if (unit.kind === 'entry') {
    placeEntryUnit(build, index, unit);
    return;
  }
  placeHeadUnit(build, index, unit);
}

function chunksForPage(indices: number[], units: ResumePageUnit[]): Chunk[] {
  const build: ChunkBuild = { chunks: [], open: null };
  for (const index of indices) {
    const unit = units[index];
    if (unit) placeUnit(build, index, unit);
  }
  closeOpenRun(build);
  return build.chunks;
}

function sectionUnits(
  wrapper: HTMLElement,
  spec: ResumePdfDocumentBlock,
): ResumePageUnit[] {
  const sectionEl = wrapper.querySelector('section');
  const contentEl = sectionEl?.lastElementChild;
  if (
    !(sectionEl instanceof HTMLElement) ||
    !(contentEl instanceof HTMLElement)
  ) {
    return [];
  }
  const head: ResumePageUnit = {
    kind: 'head',
    height: sectionEl.offsetHeight - contentEl.offsetHeight,
    section: spec.sectionIndex,
  };
  const entries: ResumePageUnit[] = [];
  Array.from(contentEl.children).forEach((article, entry) => {
    if (article instanceof HTMLElement) {
      entries.push({
        kind: 'entry',
        height: article.offsetHeight,
        section: spec.sectionIndex,
        entry,
        entryGap: spec.entryGap,
      });
    }
  });
  return [head, ...entries];
}

function unitsForWrapper(
  wrapper: HTMLElement,
  spec: ResumePdfDocumentBlock | undefined,
): ResumePageUnit[] {
  if (spec?.kind !== 'section') {
    return [{ kind: 'block', height: wrapper.offsetHeight, node: spec?.node }];
  }
  return sectionUnits(wrapper, spec);
}

function measureUnits(
  container: HTMLElement,
  blocks: ResumePdfDocumentBlock[],
): ResumePageUnit[] {
  const units: ResumePageUnit[] = [];
  container
    .querySelectorAll<HTMLElement>('[data-pdf-block]')
    .forEach((wrapper, index) => {
      units.push(...unitsForWrapper(wrapper, blocks[index]));
    });
  return units;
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
      <Box ref={probeRef} aria-hidden data-pdf-probe sx={probeBoxSx} />
      <Box ref={measureRef} aria-hidden sx={measureBoxSx}>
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

function PagedPages({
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

/**
 * Renders the resume as fixed A4 pages. A hidden measuring pass captures
 * every block/entry height, `packPageUnits` distributes them across pages,
 * and each page re-renders only its slice — section continuations use the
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
    const units = measureUnits(container, blocks);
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
