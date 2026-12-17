import { useCallback, useState } from 'react';
import type { ResumePdfViewerMode } from './types';

/** Page lateral margins in millimetres - the unit the print page uses. */
export interface PageMargins {
  leftMm: number;
  rightMm: number;
}

export type PageMarginSide = 'left' | 'right';

/** CSS px to mm at 96dpi. */
export const MM_PER_PX = 25.4 / 96;
/** Content must keep at least this much width between the margins. */
export const MIN_CONTENT_MM = 60;
/** Rounding granularity for margin values (half-millimetre). */
const MARGIN_STEP_MM = 0.5;
/** A4 width - the paged renderer always measures against 210mm pages. */
export const A4_WIDTH_MM = 210;
const PAGED_DEFAULT_MARGIN_MM = 14;
const CONTINUOUS_DEFAULT_MARGIN_MM = 8;

export function defaultMarginsForMode(mode: ResumePdfViewerMode): PageMargins {
  const mm =
    mode === 'multi-page'
      ? PAGED_DEFAULT_MARGIN_MM
      : CONTINUOUS_DEFAULT_MARGIN_MM;
  return { leftMm: mm, rightMm: mm };
}

/**
 * Page width in mm. Paged content is always A4; the fluid one-page paper
 * tracks the container, so its width derives from the observed px width
 * (0 until first layout - callers should treat margins as unset then).
 */
export function pageWidthMm(
  mode: ResumePdfViewerMode,
  containerWidthPx: number,
): number {
  if (mode === 'multi-page') return A4_WIDTH_MM;
  return containerWidthPx > 0 ? containerWidthPx * MM_PER_PX : 0;
}

function roundMargin(valueMm: number): number {
  return Math.round(valueMm / MARGIN_STEP_MM) * MARGIN_STEP_MM;
}

/**
 * Clamp one margin so it stays non-negative, keeps MIN_CONTENT_MM of
 * content between the two margins, and snaps to half-millimetre steps.
 * `otherMm` is the opposite side's current value.
 */
export function clampMarginMm(
  widthMm: number,
  valueMm: number,
  otherMm: number,
): number {
  const max = Math.max(0, widthMm - MIN_CONTENT_MM - otherMm);
  return roundMargin(Math.min(max, Math.max(0, valueMm)));
}

/** Convert a pointer-pixel delta into a margin delta at the current zoom. */
export function pxDeltaToMm(deltaPx: number, scale: number): number {
  return scale > 0 ? (deltaPx / scale) * MM_PER_PX : 0;
}

/** Margins re-clamped to the current page width (container may have shrunk). */
export function effectiveMargins(
  margins: PageMargins,
  widthMm: number,
): PageMargins {
  if (widthMm <= 0) return margins;
  return {
    leftMm: clampMarginMm(widthMm, margins.leftMm, margins.rightMm),
    rightMm: clampMarginMm(widthMm, margins.rightMm, margins.leftMm),
  };
}

export interface PageMarginState {
  margins: PageMargins;
  /** Set one side, clamped against `widthMm` and the opposite side. */
  setMargin: (side: PageMarginSide, valueMm: number, widthMm: number) => void;
  resetMargins: () => void;
}

/**
 * Session-only lateral margin state for the resume viewer. Resets when the
 * viewer mode changes; values are re-clamped at the interaction site via
 * `clampMarginMm`/`effectiveMargins` because the page width is only known
 * to the chrome (container width for one-page, fixed A4 for paged).
 */
export function usePageMargins(mode: ResumePdfViewerMode): PageMarginState {
  const [state, setState] = useState(() => ({
    mode,
    margins: defaultMarginsForMode(mode),
  }));
  // Render-phase reset on mode change (React's derived-state pattern) so a
  // mode switch never paints one frame with the other mode's margins.
  if (state.mode !== mode) {
    setState({ mode, margins: defaultMarginsForMode(mode) });
  }
  const margins = state.margins;

  const setMargin = useCallback(
    (side: PageMarginSide, valueMm: number, widthMm: number) => {
      setState((current) => {
        const otherMm =
          side === 'left' ? current.margins.rightMm : current.margins.leftMm;
        const clamped = clampMarginMm(widthMm, valueMm, otherMm);
        const key = side === 'left' ? 'leftMm' : 'rightMm';
        return {
          ...current,
          margins: { ...current.margins, [key]: clamped },
        };
      });
    },
    [],
  );

  const resetMargins = useCallback(() => {
    setState((current) => ({
      ...current,
      margins: defaultMarginsForMode(current.mode),
    }));
  }, []);

  return { margins, setMargin, resetMargins };
}
