import type { ReactNode } from 'react';
import { MarginRuler, VerticalMarginRuler } from './MarginRuler';
import {
  defaultMarginsForMode,
  effectiveMargins,
  type PageMarginSide,
  type PageMargins,
  usePageMargins,
} from './pageMargins';
import type { ResumePdfMarginLabels, ResumePdfViewerMode } from './types';
import { ViewerOverflowMenu } from './ViewerOverflowMenu';

type MarginChangeHandler = (
  side: PageMarginSide,
  valueMm: number,
  extentMm: number,
) => void;

function MarginRulerSlot({
  labels,
  margins,
  widthMm,
  scale,
  onMarginChange,
}: {
  labels: ResumePdfMarginLabels | undefined;
  margins: PageMargins | undefined;
  widthMm: number;
  scale: number;
  onMarginChange: MarginChangeHandler;
}) {
  if (!labels || !margins || widthMm <= 0) return null;
  return (
    <MarginRuler
      labels={labels}
      margins={margins}
      pageWidthMm={widthMm}
      scale={scale}
      onMarginChange={(side, valueMm) => {
        onMarginChange(side, valueMm, widthMm);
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
  /** Toolbar overflow menu; null without labels. */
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

/**
 * Margin overlay: the effective (size-clamped) margins for the page
 * surface, the horizontal ruler above the page, the vertical ruler beside
 * it (paged only), and the toolbar overflow menu - all gated on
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
  const effective = marginLabels
    ? effectiveMargins(margins, widthMm, heightMm)
    : undefined;
  const defaults = defaultMarginsForMode(mode);
  const marginsAtDefault =
    effective !== undefined &&
    effective.leftMm === defaults.leftMm &&
    effective.rightMm === defaults.rightMm &&
    effective.topMm === defaults.topMm &&
    effective.bottomMm === defaults.bottomMm;
  return {
    effective,
    ruler: (
      <MarginRulerSlot
        labels={marginLabels}
        margins={effective}
        widthMm={widthMm}
        scale={scale}
        onMarginChange={setMargin}
      />
    ),
    // Null (not an empty slot) when the ruler can't render, so the page
    // surface keeps its fixed 210mm width instead of growing for a
    // ruler that isn't there.
    sideRuler:
      mode === 'multi-page' && marginLabels && effective && heightMm > 0 ? (
        <VerticalMarginRuler
          labels={marginLabels}
          margins={effective}
          pageHeightMm={heightMm}
          scale={scale}
          onMarginChange={(side, valueMm) => {
            setMargin(side, valueMm, heightMm);
          }}
        />
      ) : null,
    marginControls: marginLabels ? (
      <ViewerOverflowMenu
        labels={marginLabels}
        disabled={marginsAtDefault}
        onReset={resetMargins}
      />
    ) : null,
  };
}
