import {
  Box,
  Button,
  GlobalStyles,
  Paper,
  Stack,
  type Theme,
} from '@mui/material';
import type { SystemStyleObject } from '@mui/system';
import { type ReactNode, useCallback } from 'react';
import {
  RESUME_PRINT_CLASS,
  resumePrintGlobalStyles,
  resumePrintPageSx,
} from '../printPage';
import { RESUME_PAGE_WIDTH_PX } from './PagedResume';
import { PdfZoomControls } from './PdfZoomControls';
import { fitScaleForWidth, useContainerWidth, usePdfZoom } from './pdfZoom';
import { usePdfZoomGestures } from './pdfZoomGestures';
import type { ResumePdfZoomLabels } from './types';

export interface ViewerChromeProps {
  /** When set, renders a print/PDF button above the page. */
  printLabel?: string | undefined;
  /** Extra controls rendered next to the print button (hidden when printing). */
  controls?: ReactNode;
  /**
   * Single-page content rendered inside the print-styled paper, spaced
   * like the resume document sections.
   */
  children?: ReactNode;
  /**
   * Paged rendering: when provided, replaces the single-page paper. The
   * tree is stacked as fixed A4 pages inside the print target (the
   * output of `PagedResume`).
   */
  pagedContent?: ReactNode;
  /** Extra styles merged into the single-page paper (e.g. max-width, centering). */
  pageSx?: SystemStyleObject<Theme> | undefined;
  /** When set, renders PDF-reader zoom controls (fit/in/out + %). */
  zoomLabels?: ResumePdfZoomLabels | undefined;
}

/**
 * Print-ready document chrome for `ResumePdfViewer`: owns the print
 * button, the print global styles, the zoom controls, and the page
 * surface. Printing uses the browser's native `window.print()` -
 * `resumePrintGlobalStyles` hides everything that is not the
 * `.resume-print-page` subtree under `@media print`, so only the
 * document reaches the page.
 */
function ViewerControls({
  printLabel,
  controls,
  zoomControls,
}: {
  printLabel?: string | undefined;
  controls?: ReactNode;
  zoomControls?: ReactNode;
}) {
  if (!printLabel && !controls && !zoomControls) return null;
  return (
    <Stack spacing={1} sx={{ mb: 1, alignItems: 'flex-start' }}>
      {printLabel ? (
        <Button
          variant="outlined"
          size="small"
          onClick={() => {
            window.print();
          }}
          data-agent-id="button"
        >
          {printLabel}
        </Button>
      ) : null}
      {controls}
      {zoomControls}
    </Stack>
  );
}

function PagedContent({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        '@media print': { gap: 0 },
      }}
    >
      {children}
    </Box>
  );
}

function SinglePage({
  children,
  pageSx,
}: {
  children?: ReactNode;
  pageSx?: SystemStyleObject<Theme> | undefined;
}) {
  return (
    <Paper
      className={RESUME_PRINT_CLASS}
      component="article"
      variant="outlined"
      square
      elevation={0}
      // Array form: MUI merges items per-property, so a consumer
      // `pageSx['@media print']` block can no longer clobber the
      // print chrome resets in `resumePrintPageSx` (a plain spread
      // would replace the whole '@media print' key).
      sx={[
        {
          width: '100%',
          p: { xs: 2.5, sm: 4 },
        },
        resumePrintPageSx,
        ...(pageSx ? [pageSx] : []),
      ]}
    >
      <Stack spacing={3}>{children}</Stack>
    </Paper>
  );
}

function ZoomSurface({
  scale,
  paged,
  children,
}: {
  scale: number;
  paged: boolean;
  children: ReactNode;
}) {
  const sx: SystemStyleObject<Theme> = {
    zoom: scale,
    '@media print': { zoom: 1 },
    ...(paged ? { width: '210mm', mx: 'auto' } : {}),
  };
  return (
    <Box data-pdf-pages={paged || undefined} data-pdf-scale={scale} sx={sx}>
      {children}
    </Box>
  );
}

function PageSurface({
  paged,
  scale,
  pageSx,
  children,
  pagedContent,
}: {
  paged: boolean;
  scale: number;
  pageSx?: SystemStyleObject<Theme> | undefined;
  children?: ReactNode;
  pagedContent?: ReactNode;
}) {
  return (
    <ZoomSurface scale={scale} paged={paged}>
      {paged ? (
        <PagedContent>{pagedContent}</PagedContent>
      ) : (
        <SinglePage pageSx={pageSx}>{children}</SinglePage>
      )}
    </ZoomSurface>
  );
}

/**
 * Zoom state + composed container ref for the scroll surface. Paged
 * content has a fixed 210mm natural width, so fit is a real scale-down;
 * the fluid one-page paper already fits, so fit is 1.
 */
function useViewerZoom(
  paged: boolean,
  zoomLabels: ResumePdfZoomLabels | undefined,
) {
  const { containerRef: widthRef, widthPx } = useContainerWidth();
  const fitScale = paged ? fitScaleForWidth(widthPx, RESUME_PAGE_WIDTH_PX) : 1;
  const zoom = usePdfZoom(fitScale);
  const { containerRef: gestureRef } = usePdfZoomGestures(
    zoom,
    zoomLabels != null,
  );
  const containerRef = useCallback(
    (node: HTMLDivElement | null) => {
      widthRef(node);
      gestureRef(node);
    },
    [widthRef, gestureRef],
  );
  const zoomControls = zoomLabels ? (
    <PdfZoomControls labels={zoomLabels} zoom={zoom} />
  ) : null;
  return { containerRef, zoom, zoomControls, zoomEnabled: zoomLabels != null };
}

export function ViewerChrome({
  printLabel,
  controls,
  children,
  pagedContent,
  pageSx,
  zoomLabels,
}: ViewerChromeProps) {
  const paged = pagedContent != null;
  const { containerRef, zoom, zoomControls, zoomEnabled } = useViewerZoom(
    paged,
    zoomLabels,
  );

  return (
    <>
      <GlobalStyles styles={resumePrintGlobalStyles} />
      <ViewerControls
        printLabel={printLabel}
        controls={controls}
        zoomControls={zoomControls}
      />
      <Box
        ref={containerRef}
        // Focusable only when zoom is enabled so keyboard shortcuts
        // (+/-/0) have a scoped target inside the document.
        tabIndex={zoomEnabled ? 0 : undefined}
        role={zoomEnabled ? 'document' : undefined}
        sx={{
          overflow: 'auto',
          maxWidth: '100%',
          '@media print': { overflow: 'visible' },
        }}
      >
        <PageSurface
          paged={paged}
          scale={zoom.scale}
          pageSx={pageSx}
          pagedContent={pagedContent}
        >
          {children}
        </PageSurface>
      </Box>
    </>
  );
}
