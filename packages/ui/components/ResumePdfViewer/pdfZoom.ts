import { useCallback, useRef, useState } from 'react';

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
  /** Jump to an absolute scale (clamped); used by wheel/pinch gestures. */
  zoomTo: (scale: number) => void;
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

/** Scale for a pinch gesture: base scale times the finger-distance ratio. */
export function pinchZoomScale(
  baseScale: number,
  baseDistance: number,
  distance: number,
): number {
  if (baseDistance <= 0 || distance <= 0) return baseScale;
  return clampPdfZoom(baseScale * (distance / baseDistance));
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

  const zoomTo = useCallback((next: number) => {
    setManual(clampPdfZoom(next));
  }, []);

  return {
    mode: manual === null ? 'fit' : 'manual',
    scale,
    percent: Math.round(scale * 100),
    zoomIn,
    zoomOut,
    zoomTo,
    resetFit,
  };
}

/**
 * Scale factor that fits a fixed-width page into the available
 * container. Content always lays out at true size (so measurement,
 * fonts, and pagination match print); `fit` only shrinks the rendered
 * result. Non-positive widths (hidden or not-yet-laid-out containers)
 * stay at 1.
 */
export function fitScaleForWidth(
  containerWidthPx: number,
  naturalWidthPx: number,
): number {
  return containerWidthPx > 0 && naturalWidthPx > 0
    ? Math.min(1, containerWidthPx / naturalWidthPx)
    : 1;
}

/**
 * Observes an element's content width via ResizeObserver (window resize
 * fallback). Callback-ref shape: attach `containerRef` to the scroll
 * container; `widthPx` is 0 until first layout.
 */
export function useContainerWidth() {
  const [widthPx, setWidthPx] = useState(0);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Callback refs are invoked with the node on mount and null on unmount,
  // so the detach path doubles as the observer/listener teardown.
  const containerRef = useCallback((node: HTMLElement | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (!node) return;
    const update = () => {
      setWidthPx(node.clientWidth);
    };
    update();
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(update);
      observer.observe(node);
      cleanupRef.current = () => {
        observer.disconnect();
      };
      return;
    }
    window.addEventListener('resize', update);
    cleanupRef.current = () => {
      window.removeEventListener('resize', update);
    };
  }, []);

  return { containerRef, widthPx };
}
