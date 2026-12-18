import { Box, Button, GlobalStyles, Stack, type Theme } from '@mui/material';
import type { SystemStyleObject } from '@mui/system';
import { type ReactNode, useCallback } from 'react';
import { resumePrintGlobalStyles } from '../printPage';
import { RESUME_PAGE_WIDTH_PX } from './PagedResume';
import { PdfZoomControls } from './PdfZoomControls';
import {
  type PageMarginSide,
  type PageMargins,
  pageHeightMm,
  pageWidthMm,
} from './pageMargins';
import { fitScaleForWidth, useContainerWidth, usePdfZoom } from './pdfZoom';
import { usePdfZoomGestures } from './pdfZoomGestures';
import type {
  ResumePdfMarginLabels,
  ResumePdfViewerMode,
  ResumePdfZoomLabels,
} from './types';
import { marginOverlay, useMarginState } from './ViewerChromeMargins';
import { PageSurface } from './ViewerSurface';

export interface ViewerChromeProps {
  /** When set, renders a print/PDF button inside the toolbar. */
  printLabel?: string | undefined;
  /** Extra controls rendered in the toolbar next to the print button. */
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
  /** When set, renders the Word-style margin ruler above the page. */
  marginLabels?: ResumePdfMarginLabels | undefined;
  /**
   * Controlled lateral margins (mm). Pair with `onMarginsChange`; when
   * omitted the chrome keeps internal session-only margin state. For
   * paged content the same margins must also reach `PagedResume`.
   */
  margins?: PageMargins | undefined;
  /** Margin change callback; `extentMm` is the page extent along the marker's axis. */
  onMarginsChange?:
    | ((side: PageMarginSide, valueMm: number, extentMm: number) => void)
    | undefined;
  /** Restore default margins (wired to the toolbar reset button). */
  onResetMargins?: (() => void) | undefined;
}

const TOOLBAR_SX = {
  mb: 1,
  px: { xs: 1, sm: 1.5 },
  py: { xs: 0.75, sm: 1 },
  bgcolor: 'action.hover',
  border: 1,
  borderColor: 'divider',
  borderRadius: 1,
  // Comfortable touch targets on coarse pointers (WCAG 2.5.8 aims
  // higher than the 24px floor; small screens get the bigger hit).
  '& .MuiButton-root': { minHeight: { xs: 40, sm: 32 } },
} as const;

function ViewerToolbar({
  printLabel,
  controls,
  zoomControls,
  marginControls,
}: {
  printLabel?: string | undefined;
  controls?: ReactNode;
  zoomControls?: ReactNode;
  marginControls?: ReactNode;
}) {
  if (!printLabel && !controls && !zoomControls && !marginControls) {
    return null;
  }
  return (
    <Box data-agent-id="viewer-toolbar" sx={TOOLBAR_SX}>
      <Stack
        direction="row"
        useFlexGap
        spacing={1}
        sx={{ alignItems: 'center', flexWrap: 'wrap' }}
      >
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
        {marginControls}
      </Stack>
    </Box>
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
  return { containerRef, zoom, zoomControls, widthPx };
}

const SCROLL_BOX_SX = {
  overflow: 'auto',
  maxWidth: '100%',
  '@media print': { overflow: 'visible' },
} as const;

/**
 * Composes zoom state, margin state, and the margin overlay (ruler +
 * reset control) for the chrome. All margin UI is gated on
 * `marginLabels` so consumers opt in by passing localized labels.
 */
function useViewerChrome({
  pagedContent,
  zoomLabels,
  marginLabels,
  margins: marginsProp,
  onMarginsChange,
  onResetMargins,
}: ViewerChromeProps) {
  const paged = pagedContent != null;
  const { containerRef, zoom, zoomControls, widthPx } = useViewerZoom(
    paged,
    zoomLabels,
  );
  const mode: ResumePdfViewerMode = paged ? 'multi-page' : 'one-page';
  const { margins, setMargin, resetMargins } = useMarginState(
    mode,
    marginsProp,
    onMarginsChange,
    onResetMargins,
  );
  const overlay = marginOverlay({
    marginLabels,
    margins,
    widthMm: pageWidthMm(mode, widthPx),
    heightMm: pageHeightMm(mode),
    scale: zoom.scale,
    mode,
    setMargin,
    resetMargins,
  });
  return {
    paged,
    containerRef,
    zoom,
    zoomControls,
    effective: overlay.effective,
    ruler: overlay.ruler,
    sideRuler: overlay.sideRuler,
    marginControls: overlay.marginControls,
  };
}

function ViewerScrollSurface({
  containerRef,
  zoomEnabled,
  paged,
  scale,
  pageSx,
  margins,
  ruler,
  sideRuler,
  pagedContent,
  children,
}: {
  containerRef: (node: HTMLDivElement | null) => void;
  zoomEnabled: boolean;
  paged: boolean;
  scale: number;
  pageSx?: SystemStyleObject<Theme> | undefined;
  margins?: PageMargins | undefined;
  ruler?: ReactNode;
  sideRuler?: ReactNode;
  pagedContent?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Box
      ref={containerRef}
      // Focusable only when zoom is enabled so keyboard shortcuts
      // (+/-/0) have a scoped target inside the document.
      tabIndex={zoomEnabled ? 0 : undefined}
      role={zoomEnabled ? 'document' : undefined}
      sx={SCROLL_BOX_SX}
    >
      <PageSurface
        paged={paged}
        scale={scale}
        pageSx={pageSx}
        margins={margins}
        ruler={ruler}
        sideRuler={sideRuler}
        pagedContent={pagedContent}
      >
        {children}
      </PageSurface>
    </Box>
  );
}

export function ViewerChrome(props: ViewerChromeProps) {
  const { printLabel, controls, children, pagedContent, pageSx, zoomLabels } =
    props;
  const {
    paged,
    containerRef,
    zoom,
    zoomControls,
    effective,
    ruler,
    sideRuler,
    marginControls,
  } = useViewerChrome(props);

  return (
    <>
      <GlobalStyles styles={resumePrintGlobalStyles} />
      <ViewerToolbar
        printLabel={printLabel}
        controls={controls}
        zoomControls={zoomControls}
        marginControls={marginControls}
      />
      <ViewerScrollSurface
        containerRef={containerRef}
        zoomEnabled={zoomLabels != null}
        paged={paged}
        scale={zoom.scale}
        pageSx={pageSx}
        margins={effective}
        ruler={ruler}
        sideRuler={sideRuler}
        pagedContent={pagedContent}
      >
        {children}
      </ViewerScrollSurface>
    </>
  );
}
