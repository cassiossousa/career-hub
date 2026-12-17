import { useCallback, useState } from 'react';

/** PDF-reader-style zoom bounds: 25% to 400% of natural size. */
export const PDF_ZOOM_MIN = 0.25;
export const PDF_ZOOM_MAX = 4;
const PDF_ZOOM_STEP = 1.25;

export type PdfZoomMode = 'fit' | 'manual';

export interface PdfZoom {
  mode: PdfZoomMode;
  /** Effective CSS `zoom` factor to apply to the page surface. */
  scale: number;
  /** `scale` as a whole-percent readout for the controls. */
  percent: number;
  zoomIn: () => void;
  zoomOut: () => void;
  resetFit: () => void;
}

export function clampPdfZoom(scale: number): number {
  return Math.min(PDF_ZOOM_MAX, Math.max(PDF_ZOOM_MIN, scale));
}

function stepPdfZoom(scale: number, direction: 1 | -1): number {
  return clampPdfZoom(
    direction === 1 ? scale * PDF_ZOOM_STEP : scale / PDF_ZOOM_STEP,
  );
}

/**
 * Zoom state for the resume viewer. `fitScale` is the auto-fit factor the
 * caller computes from its container (1 when the content already fits);
 * in `fit` mode the effective scale tracks it, and the first zoom
 * gesture snapshots it into `manual` mode so stepping starts from what
 * the user actually sees - the same fit-then-zoom behavior PDF readers
 * have. Scale is a fraction of natural size: for paged A4 content
 * `scale: 1` is true 210mm size, so `percent` reads as a real PDF %.
 */
export function usePdfZoom(fitScale: number): PdfZoom {
  const [manual, setManual] = useState<number | null>(null);
  const scale = manual ?? fitScale;

  const zoomIn = useCallback(() => {
    setManual((current) => stepPdfZoom(current ?? fitScale, 1));
  }, [fitScale]);

  const zoomOut = useCallback(() => {
    setManual((current) => stepPdfZoom(current ?? fitScale, -1));
  }, [fitScale]);

  const resetFit = useCallback(() => {
    setManual(null);
  }, []);

  return {
    mode: manual === null ? 'fit' : 'manual',
    scale,
    percent: Math.round(scale * 100),
    zoomIn,
    zoomOut,
    resetFit,
  };
}
