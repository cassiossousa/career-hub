import { Button } from '@mui/material';
import type { ReactNode } from 'react';
import { MarginRuler, VerticalMarginRuler } from './MarginRuler';
import {
  effectiveMargins,
  type PageMarginSide,
  type PageMargins,
  usePageMargins,
} from './pageMargins';
import type { ResumePdfMarginLabels, ResumePdfViewerMode } from './types';

type MarginChangeHandler = (
  side: PageMarginSide,
  valueMm: number,
  extentMm: number,
) => void;

interface MarginRulerNodeArgs {
  labels: ResumePdfMarginLabels;
  margins: PageMargins;
  extentMm: number;
  scale: number;
  setMargin: MarginChangeHandler;
}

function rulerNode({
  labels,
  margins,
  extentMm,
  scale,
  setMargin,
}: MarginRulerNodeArgs): ReactNode {
  return (
    <MarginRuler
      labels={labels}
      margins={margins}
      pageWidthMm={extentMm}
      scale={scale}
      onMarginChange={(side, valueMm) => {
        setMargin(side, valueMm, extentMm);
      }}
    />
  );
}

function sideRulerNode({
  mode,
  labels,
  margins,
  extentMm,
  scale,
  setMargin,
}: MarginRulerNodeArgs & { mode: ResumePdfViewerMode }): ReactNode {
  // Null (not an element that renders null) when the ruler can't
  // render, so the page surface keeps its fixed 210mm width instead of
  // growing for a ruler that isn't there.
  if (mode !== 'multi-page' || extentMm <= 0) return null;
  return (
    <VerticalMarginRuler
      labels={labels}
      margins={margins}
      pageHeightMm={extentMm}
      scale={scale}
      onMarginChange={(side, valueMm) => {
        setMargin(side, valueMm, extentMm);
      }}
    />
  );
}

/**
 * Margin state for the chrome: controlled margins win; otherwise a
 * session-only `usePageMargins` fallback keyed by viewer mode.
 */
export function useMarginState(
  mode: ResumePdfViewerMode,
  margins: PageMargins | undefined,
  onMarginsChange: MarginChangeHandler | undefined,
  onResetMargins: (() => void) | undefined,
) {
  const fallback = usePageMargins(mode);
  return {
    margins: margins ?? fallback.margins,
    setMargin:
      onMarginsChange ??
      ((side: PageMarginSide, valueMm: number, extentMm: number) => {
        fallback.setMargin(side, valueMm, extentMm);
      }),
    resetMargins: onResetMargins ?? fallback.resetMargins,
  };
}

export interface MarginOverlay {
  /** Size-clamped margins for the page surface; undefined without labels. */
  effective: PageMargins | undefined;
  /** Ruler rendered above the page inside the zoom surface. */
  ruler: ReactNode;
  /** Vertical ruler beside the page; paged mode only, else null. */
  sideRuler: ReactNode;
  /** Always-visible reset-to-defaults button; null without labels. */
  marginControls: ReactNode;
}

interface MarginOverlayArgs {
  marginLabels: ResumePdfMarginLabels | undefined;
  margins: PageMargins;
  widthMm: number;
  heightMm: number;
  scale: number;
  mode: ResumePdfViewerMode;
  setMargin: MarginChangeHandler;
  resetMargins: () => void;
}

function resetButtonNode(
  labels: ResumePdfMarginLabels,
  resetMargins: () => void,
): ReactNode {
  return (
    <Button
      variant="outlined"
      size="small"
      onClick={resetMargins}
      data-agent-id="margins-reset"
    >
      {labels.reset}
    </Button>
  );
}

/**
 * Margin overlay: the effective (size-clamped) margins for the page
 * surface, the horizontal ruler above the page, the vertical ruler beside
 * it (paged only), and the toolbar reset button - all gated on
 * `marginLabels` so consumers opt in by passing localized labels.
 */
export function marginOverlay({
  marginLabels,
  margins,
  widthMm,
  heightMm,
  scale,
  mode,
  setMargin,
  resetMargins,
}: MarginOverlayArgs): MarginOverlay {
  if (marginLabels === undefined) {
    return {
      effective: undefined,
      ruler: null,
      sideRuler: null,
      marginControls: null,
    };
  }
  const effective = effectiveMargins(margins, widthMm, heightMm);
  return {
    effective,
    ruler: rulerNode({
      labels: marginLabels,
      margins: effective,
      extentMm: widthMm,
      scale,
      setMargin,
    }),
    sideRuler: sideRulerNode({
      mode,
      labels: marginLabels,
      margins: effective,
      extentMm: heightMm,
      scale,
      setMargin,
    }),
    marginControls: resetButtonNode(marginLabels, resetMargins),
  };
}
