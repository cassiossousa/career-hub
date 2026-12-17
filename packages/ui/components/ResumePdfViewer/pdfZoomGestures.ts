import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { clampPdfZoom, type PdfZoom, pinchZoomScale } from './pdfZoom';

/** Exponential wheel rate: ~20% scale change per 100px of wheel delta. */
const WHEEL_ZOOM_RATE = 0.002;
/** DOM_DELTA_LINE is 1; convert line-mode wheels to pixels. */
const WHEEL_LINE_PX = 16;
const ZOOM_IN_KEYS = new Set(['+', '=']);
const ZOOM_OUT_KEYS = new Set(['-', '_']);

type ZoomRef = { current: PdfZoom };
type PendingScroll = { left: number; top: number } | null;

function isFormField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest('input, textarea, select, [contenteditable="true"]') !== null
  );
}

function pointerDistance(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

type ZoomKeyAction = 'in' | 'out' | 'fit';

function zoomKeyAction(key: string, modified: boolean): ZoomKeyAction | null {
  if (ZOOM_IN_KEYS.has(key)) return 'in';
  if (ZOOM_OUT_KEYS.has(key)) return 'out';
  return modified && key === '0' ? 'fit' : null;
}

function applyZoomKey(zoom: PdfZoom, action: ZoomKeyAction): void {
  if (action === 'in') zoom.zoomIn();
  else if (action === 'out') zoom.zoomOut();
  else zoom.resetFit();
}

/** Scroll offsets that keep the cursor's content point stationary. */
function anchoredScroll(
  node: HTMLElement,
  clientX: number,
  clientY: number,
  ratio: number,
): PendingScroll {
  const rect = node.getBoundingClientRect();
  const relX = clientX - rect.left;
  const relY = clientY - rect.top;
  return {
    left: (node.scrollLeft + relX) * ratio - relX,
    top: (node.scrollTop + relY) * ratio - relY,
  };
}

function attachWheel(
  node: HTMLElement,
  zoomRef: ZoomRef,
  pendingScrollRef: { current: PendingScroll },
): () => void {
  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const z = zoomRef.current;
    const delta =
      event.deltaMode === 1 ? event.deltaY * WHEEL_LINE_PX : event.deltaY;
    const clamped = clampPdfZoom(z.scale * Math.exp(-delta * WHEEL_ZOOM_RATE));
    if (clamped === z.scale) return;
    // CSS zoom scales from the top-left, so scroll offsets rescale by
    // the same ratio around the pointer position; applied post-render.
    pendingScrollRef.current = anchoredScroll(
      node,
      event.clientX,
      event.clientY,
      clamped / z.scale,
    );
    z.zoomTo(clamped);
  };
  node.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    node.removeEventListener('wheel', onWheel);
  };
}

interface PinchState {
  pointers: Map<number, { x: number; y: number }>;
  distance: number;
  baseScale: number;
}

function pinchPoints(state: PinchState): number {
  const [first, second] = [...state.pointers.values()];
  return first && second ? pointerDistance(first, second) : 0;
}

function onPinchDown(node: HTMLElement, state: PinchState, zoomRef: ZoomRef) {
  return (event: PointerEvent) => {
    state.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (state.pointers.size === 2) {
      state.distance = pinchPoints(state);
      state.baseScale = zoomRef.current.scale;
      // Two fingers mean pinch, not scroll - suppress native gestures
      // for the duration of the pinch.
      node.style.touchAction = 'none';
    }
    if (typeof node.setPointerCapture === 'function') {
      node.setPointerCapture(event.pointerId);
    }
  };
}

function onPinchMove(state: PinchState, zoomRef: ZoomRef) {
  return (event: PointerEvent) => {
    const point = state.pointers.get(event.pointerId);
    if (!point || state.pointers.size !== 2 || state.distance === 0) return;
    point.x = event.clientX;
    point.y = event.clientY;
    const next = pinchZoomScale(
      state.baseScale,
      state.distance,
      pinchPoints(state),
    );
    if (next !== zoomRef.current.scale) {
      zoomRef.current.zoomTo(next);
    }
  };
}

function onPinchEnd(
  node: HTMLElement,
  state: PinchState,
  previousTouchAction: string,
) {
  return (event: PointerEvent) => {
    state.pointers.delete(event.pointerId);
    if (state.pointers.size < 2) {
      state.distance = 0;
      node.style.touchAction = previousTouchAction;
    }
  };
}

function attachPinch(node: HTMLElement, zoomRef: ZoomRef): () => void {
  const state: PinchState = {
    pointers: new Map(),
    distance: 0,
    baseScale: 1,
  };
  const previousTouchAction = node.style.touchAction;
  const down = onPinchDown(node, state, zoomRef);
  const move = onPinchMove(state, zoomRef);
  const end = onPinchEnd(node, state, previousTouchAction);
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  return () => {
    node.removeEventListener('pointerdown', down);
    node.removeEventListener('pointermove', move);
    node.removeEventListener('pointerup', end);
    node.removeEventListener('pointercancel', end);
    node.style.touchAction = previousTouchAction;
  };
}

function attachDomGestures(
  node: HTMLElement,
  zoomRef: ZoomRef,
  pendingScrollRef: { current: PendingScroll },
): () => void {
  const cleanups = [
    attachWheel(node, zoomRef, pendingScrollRef),
    attachPinch(node, zoomRef),
  ];
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

function useZoomKeyboard(
  nodeRef: { current: HTMLElement | null },
  zoomRef: ZoomRef,
  enabled: boolean,
): void {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const node = nodeRef.current;
      if (!node?.contains(document.activeElement)) return;
      if (isFormField(event.target)) return;
      const action = zoomKeyAction(event.key, event.ctrlKey || event.metaKey);
      if (!action) return;
      event.preventDefault();
      applyZoomKey(zoomRef.current, action);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [nodeRef, zoomRef, enabled]);
}

/**
 * PDF-reader input modalities for the zoom surface: Ctrl/Cmd+wheel
 * zoom anchored at the cursor, keyboard shortcuts scoped to focus
 * inside the viewer, and two-pointer pinch on touch screens. Attach
 * `containerRef` to the same scroll container that `useContainerWidth`
 * observes; listeners detach when the node unmounts or `enabled` flips.
 */
export function usePdfZoomGestures(zoom: PdfZoom, enabled: boolean) {
  const nodeRef = useRef<HTMLElement | null>(null);
  const zoomRef = useRef(zoom);
  const pendingScrollRef = useRef<PendingScroll>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
  });

  // Wheel gestures record the scroll compensation before zoomTo; apply
  // it after every render, before paint. pendingScrollRef is null unless
  // a wheel gesture just changed the scale, so this is a no-op otherwise.
  useLayoutEffect(() => {
    const pending = pendingScrollRef.current;
    pendingScrollRef.current = null;
    const node = nodeRef.current;
    if (!pending || !node) return;
    node.scrollLeft = pending.left;
    node.scrollTop = pending.top;
  });

  useZoomKeyboard(nodeRef, zoomRef, enabled);

  const containerRef = useCallback(
    (node: HTMLElement | null) => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      nodeRef.current = node;
      if (!node || !enabled) return;
      cleanupRef.current = attachDomGestures(node, zoomRef, pendingScrollRef);
    },
    [enabled],
  );

  return { containerRef };
}
