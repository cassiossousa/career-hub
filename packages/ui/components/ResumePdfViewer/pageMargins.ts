import { useCallback, useState } from 'react';
import type { ResumePdfViewerMode } from './types';

/** Page lateral margins in millimetres - the unit the print page uses. */
export interface PageMargins {
  leftMm: number;
  rightMm: number;
}

export type PageMarginSide = 'left' | 'right';

/**
 * CSS px to mm at 96dpi.
 * @public - exported for specs; used internally.
 */
export const MM_PER_PX = 25.4 / 96;
/**
 * Content must keep at least this much width between the margins.
 * @public - exported for specs; used internally.
 */
export const MIN_CONTENT_MM = 60;
/** Rounding granularity for margin values (half-millimetre). */
const MARGIN_STEP_MM = 0.5;
/**
 * A4 width - the paged renderer always measures against 210mm pages.
 * @public - exported for specs; used internally.
 */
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

const TICK_STEP_MM = 10;
const MAJOR_TICK_STEP_MM = 50;
const KEYBOARD_STEP_MM = 1;
const KEYBOARD_STEP_LARGE_MM = 10;

export interface RulerTick {
  mm: number;
  major: boolean;
}

/**
 * Tick positions in mm across the ruler, 0..widthMm inclusive. Major
 * ticks (every 50mm) carry the numeric labels.
 * @public - exported for specs; used internally.
 */
export function rulerTicks(widthMm: number): RulerTick[] {
  const ticks: RulerTick[] = [];
  for (let mm = 0; mm <= widthMm + 0.001; mm += TICK_STEP_MM) {
    ticks.push({ mm, major: mm % MAJOR_TICK_STEP_MM === 0 });
  }
  return ticks;
}

/**
 * Position of a mm offset as a percentage of the ruler width.
 * @public - exported for specs; used internally.
 */
export function percentOf(mm: number, widthMm: number): number {
  return widthMm > 0 ? (mm / widthMm) * 100 : 0;
}

const ARROW_DELTAS: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowLeft: -1,
};

/**
 * Next margin value for a key press on a ruler marker, or null for
 * unmapped keys. The left marker grows on ArrowRight and the right
 * marker mirrors; Home/End jump to the bounds and shift takes 10mm
 * steps instead of 1mm.
 * @public - exported for specs; used internally.
 */
export function nextMarginMm({
  side,
  key,
  shiftKey,
  valueMm,
  maxMm,
}: {
  side: PageMarginSide;
  key: string;
  shiftKey: boolean;
  valueMm: number;
  maxMm: number;
}): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return maxMm;
  const delta = ARROW_DELTAS[key];
  if (delta === undefined) return null;
  const direction = side === 'left' ? 1 : -1;
  const step = shiftKey ? KEYBOARD_STEP_LARGE_MM : KEYBOARD_STEP_MM;
  return valueMm + direction * step * delta;
}

/**
 * Margin implied by a tap at `clientX` on a ruler whose content box is
 * `rectLeft..rectLeft+rectWidth` px wide. Taps left of center set the
 * left margin, right of center the right margin. Returns null when the
 * ruler has no measurable width.
 * @public - exported for specs; used internally.
 */
export function marginAtClientX(
  clientX: number,
  rectLeft: number,
  rectWidth: number,
  widthMm: number,
): { side: PageMarginSide; valueMm: number } | null {
  if (rectWidth <= 0) return null;
  const tapMm = ((clientX - rectLeft) / rectWidth) * widthMm;
  const side: PageMarginSide = tapMm < widthMm / 2 ? 'left' : 'right';
  return { side, valueMm: side === 'left' ? tapMm : widthMm - tapMm };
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
