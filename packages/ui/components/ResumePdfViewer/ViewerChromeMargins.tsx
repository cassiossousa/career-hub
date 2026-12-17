import { Button } from '@mui/material';
import type { ReactNode } from 'react';
import { MarginRuler } from './MarginRuler';
import {
  defaultMarginsForMode,
  effectiveMargins,
  type PageMarginSide,
  type PageMargins,
  usePageMargins,
} from './pageMargins';
import type { ResumePdfMarginLabels, ResumePdfViewerMode } from './types';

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
  onMarginChange: (
    side: PageMarginSide,
    valueMm: number,
    widthMm: number,
  ) => void;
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

function MarginResetButton({
  labels,
  disabled,
  onReset,
}: {
  labels: ResumePdfMarginLabels;
  disabled: boolean;
  onReset: () => void;
}) {
  return (
    <Button
      size="small"
      variant="outlined"
      disabled={disabled}
      onClick={onReset}
      data-agent-id="margins-reset"
    >
      {labels.reset}
    </Button>
  );
}

/**
 * Margin state for the chrome: controlled margins win; otherwise a
 * session-only `usePageMargins` fallback keyed by viewer mode.
 */
export function useMarginState(
  mode: ResumePdfViewerMode,
  margins: PageMargins | undefined,
  onMarginsChange:
    | ((side: PageMarginSide, valueMm: number, widthMm: number) => void)
    | undefined,
  onResetMargins: (() => void) | undefined,
) {
  const fallback = usePageMargins(mode);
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

export interface MarginOverlay {
  /** Width-clamped margins for the page surface; undefined without labels. */
  effective: PageMargins | undefined;
  /** Ruler rendered above the page inside the zoom surface. */
  ruler: ReactNode;
  /** Toolbar reset button; null without labels. */
  marginControls: ReactNode;
}

interface MarginOverlayArgs {
  marginLabels: ResumePdfMarginLabels | undefined;
  margins: PageMargins;
  widthMm: number;
  scale: number;
  mode: ResumePdfViewerMode;
  setMargin: (side: PageMarginSide, valueMm: number, widthMm: number) => void;
  resetMargins: () => void;
}

/**
 * Margin overlay: the effective (width-clamped) margins for the page
 * surface, the ruler rendered above the page, and the toolbar reset
 * button - all gated on `marginLabels` so consumers opt in by passing
 * localized labels.
 */
export function marginOverlay({
  marginLabels,
  margins,
  widthMm,
  scale,
  mode,
  setMargin,
  resetMargins,
}: MarginOverlayArgs): MarginOverlay {
  const effective = marginLabels
    ? effectiveMargins(margins, widthMm)
    : undefined;
  const defaults = defaultMarginsForMode(mode);
  const marginsAtDefault =
    effective !== undefined &&
    effective.leftMm === defaults.leftMm &&
    effective.rightMm === defaults.rightMm;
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
    marginControls: marginLabels ? (
      <MarginResetButton
        labels={marginLabels}
        disabled={marginsAtDefault}
        onReset={resetMargins}
      />
    ) : null,
  };
}
