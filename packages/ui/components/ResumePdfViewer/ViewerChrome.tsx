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
import { MarginRuler } from './MarginRuler';
import { RESUME_PAGE_WIDTH_PX } from './PagedResume';
import { PdfZoomControls } from './PdfZoomControls';
import {
  defaultMarginsForMode,
  effectiveMargins,
  type PageMarginSide,
  type PageMargins,
  pageWidthMm,
  usePageMargins,
} from './pageMargins';
import { fitScaleForWidth, useContainerWidth, usePdfZoom } from './pdfZoom';
import { usePdfZoomGestures } from './pdfZoomGestures';
import type {
  ResumePdfMarginLabels,
  ResumePdfViewerMode,
  ResumePdfZoomLabels,
} from './types';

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
  /** Margin change callback; `widthMm` is the page width to clamp against. */
  onMarginsChange?:
    | ((side: PageMarginSide, valueMm: number, widthMm: number) => void)
    | undefined;
  /** Restore default margins (wired to the toolbar reset button). */
  onResetMargins?: (() => void) | undefined;
}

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
    <Box
      data-agent-id="viewer-toolbar"
      sx={{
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
      }}
    >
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
  margins,
}: {
  children?: ReactNode;
  pageSx?: SystemStyleObject<Theme> | undefined;
  margins?: PageMargins | undefined;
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
          // Adjustable lateral margins become real padding, so the
          // printed page keeps exactly what the ruler shows. Vertical
          // padding stays responsive.
          ...(margins
            ? {
                pt: { xs: 2.5, sm: 4 },
                pb: { xs: 2.5, sm: 4 },
                pl: `${margins.leftMm}mm`,
                pr: `${margins.rightMm}mm`,
              }
            : { p: { xs: 2.5, sm: 4 } }),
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
  ruler,
  children,
}: {
  scale: number;
  paged: boolean;
  ruler?: ReactNode;
  children: ReactNode;
}) {
  const sx: SystemStyleObject<Theme> = {
    zoom: scale,
    '@media print': { zoom: 1 },
    ...(paged ? { width: '210mm', mx: 'auto' } : {}),
  };
  return (
    <Box data-pdf-pages={paged || undefined} data-pdf-scale={scale} sx={sx}>
      {ruler}
      {children}
    </Box>
  );
}

function PageSurface({
  paged,
  scale,
  pageSx,
  margins,
  ruler,
  children,
  pagedContent,
}: {
  paged: boolean;
  scale: number;
  pageSx?: SystemStyleObject<Theme> | undefined;
  margins?: PageMargins | undefined;
  ruler?: ReactNode;
  children?: ReactNode;
  pagedContent?: ReactNode;
}) {
  return (
    <ZoomSurface scale={scale} paged={paged} ruler={ruler}>
      {paged ? (
        <PagedContent>{pagedContent}</PagedContent>
      ) : (
        <SinglePage pageSx={pageSx} margins={margins}>
          {children}
        </SinglePage>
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
  return { containerRef, zoom, zoomControls, widthPx };
}

function useMarginState(
  paged: boolean,
  margins: PageMargins | undefined,
  onMarginsChange:
    | ((side: PageMarginSide, valueMm: number, widthMm: number) => void)
    | undefined,
  onResetMargins: (() => void) | undefined,
) {
  const fallback = usePageMargins(paged ? 'multi-page' : 'one-page');
  return {
    margins: margins ?? fallback.margins,
    setMargin:
      onMarginsChange ??
      ((side: PageMarginSide, valueMm: number, widthMm: number) => {
        fallback.setMargin(side, valueMm, widthMm);
      }),
    resetMargins: onResetMargins ?? fallback.resetMargins,
  };
}

export function ViewerChrome({
  printLabel,
  controls,
  children,
  pagedContent,
  pageSx,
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
    paged,
    marginsProp,
    onMarginsChange,
    onResetMargins,
  );
  const widthMm = pageWidthMm(mode, widthPx);
  const effective = marginLabels
    ? effectiveMargins(margins, widthMm)
    : undefined;
  const defaults = defaultMarginsForMode(mode);
  const marginsAtDefault =
    effective !== undefined &&
    effective.leftMm === defaults.leftMm &&
    effective.rightMm === defaults.rightMm;

  const ruler =
    marginLabels && effective && widthMm > 0 ? (
      <MarginRuler
        labels={marginLabels}
        margins={effective}
        pageWidthMm={widthMm}
        scale={zoom.scale}
        onMarginChange={(side, valueMm) => {
          setMargin(side, valueMm, widthMm);
        }}
      />
    ) : null;

  const marginControls = marginLabels ? (
    <Button
      size="small"
      variant="outlined"
      disabled={marginsAtDefault}
      onClick={resetMargins}
      data-agent-id="margins-reset"
    >
      {marginLabels.reset}
    </Button>
  ) : null;

  return (
    <>
      <GlobalStyles styles={resumePrintGlobalStyles} />
      <ViewerToolbar
        printLabel={printLabel}
        controls={controls}
        zoomControls={zoomControls}
        marginControls={marginControls}
      />
      <Box
        ref={containerRef}
        // Focusable only when zoom is enabled so keyboard shortcuts
        // (+/-/0) have a scoped target inside the document.
        tabIndex={zoomLabels != null ? 0 : undefined}
        role={zoomLabels != null ? 'document' : undefined}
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
          margins={effective}
          ruler={ruler}
          pagedContent={pagedContent}
        >
          {children}
        </PageSurface>
      </Box>
    </>
  );
}
