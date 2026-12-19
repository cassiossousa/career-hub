import { Box } from '@mui/material';
import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import {
  clampMarginMm,
  MARGIN_SIDE_DIRECTION,
  nextMarginMm,
  type PageMarginSide,
  type PageMargins,
  percentOf,
  pxDeltaToMm,
} from './pageMargins';
import type { ResumePdfMarginLabels } from './types';

const MARKER_HIT_PX = 44;
const TAP_SLOP_PX = 4;

export type MarginMarkerOrientation = 'horizontal' | 'vertical';

interface DragState {
  startClient: number;
  startMm: number;
  moved: boolean;
}

function clientCoordinate(
  event: PointerEvent<HTMLDivElement>,
  orientation: MarginMarkerOrientation,
) {
  return orientation === 'vertical' ? event.clientY : event.clientX;
}

interface MarkerDragOptions {
  side: PageMarginSide;
  valueMm: number;
  scale: number;
  orientation: MarginMarkerOrientation;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}

function useMarkerDrag({
  side,
  valueMm,
  scale,
  orientation,
  onMarginChange,
}: MarkerDragOptions) {
  const dragRef = useRef<DragState | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Touch/pen report button 0; jsdom's synthetic events leave it
    // undefined, so only reject when a real non-primary button is seen.
    if (typeof event.button === 'number' && event.button !== 0) return;
    event.stopPropagation();
    dragRef.current = {
      startClient: clientCoordinate(event, orientation),
      startMm: valueMm,
      moved: false,
    };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const deltaPx = clientCoordinate(event, orientation) - drag.startClient;
    if (Math.abs(deltaPx) > TAP_SLOP_PX) drag.moved = true;
    if (drag.moved) {
      const deltaMm = pxDeltaToMm(deltaPx, scale);
      onMarginChange(
        side,
        drag.startMm + MARGIN_SIDE_DIRECTION[side] * deltaMm,
      );
    }
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  };
}

const TRIANGLE_SX = {
  width: 0,
  height: 0,
  mt: '2px',
  borderLeft: '5px solid transparent',
  borderRight: '5px solid transparent',
  borderTop: '6px solid',
  borderTopColor: 'text.secondary',
} as const;

const VERTICAL_TRIANGLE_SX = {
  ...TRIANGLE_SX,
  transform: 'rotate(-90deg)',
} as const;

function MarkerTriangle({
  orientation,
}: {
  orientation: MarginMarkerOrientation;
}) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={orientation === 'vertical' ? VERTICAL_TRIANGLE_SX : TRIANGLE_SX}
    />
  );
}

function markerSx(
  positionMm: number,
  spanMm: number,
  orientation: MarginMarkerOrientation,
) {
  const shared = {
    position: 'absolute',
    display: 'flex',
    justifyContent: 'center',
    touchAction: 'none',
    '&:focus-visible': {
      outline: '2px solid',
      outlineColor: 'primary.main',
      outlineOffset: -2,
    },
  } as const;
  if (orientation === 'vertical') {
    return {
      ...shared,
      top: `${percentOf(positionMm, spanMm)}%`,
      left: 0,
      right: 0,
      height: MARKER_HIT_PX,
      transform: 'translateY(-50%)',
      cursor: 'ns-resize',
    } as const;
  }
  return {
    ...shared,
    top: 0,
    bottom: 0,
    left: `${percentOf(positionMm, spanMm)}%`,
    width: MARKER_HIT_PX,
    transform: 'translateX(-50%)',
    cursor: 'ew-resize',
  } as const;
}

function sliderAria(
  label: string,
  valueMm: number,
  maxMm: number,
  orientation: MarginMarkerOrientation,
): Record<string, string | number> {
  return {
    role: 'slider',
    'aria-label': label,
    'aria-orientation': orientation,
    'aria-valuemin': 0,
    'aria-valuemax': maxMm,
    'aria-valuenow': valueMm,
    'aria-valuetext': `${valueMm} mm`,
  };
}

interface MarginMarkerProps {
  side: PageMarginSide;
  valueMm: number;
  maxMm: number;
  /** Marker position in mm from the ruler's start edge (left or top). */
  positionMm: number;
  /** Page extent along the ruler's axis, in mm. */
  spanMm: number;
  scale: number;
  orientation: MarginMarkerOrientation;
  label: string;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}

function MarginMarker(props: MarginMarkerProps) {
  const {
    side,
    valueMm,
    maxMm,
    positionMm,
    spanMm,
    scale,
    orientation,
    label,
    onMarginChange,
  } = props;
  const drag = useMarkerDrag({
    side,
    valueMm,
    scale,
    orientation,
    onMarginChange,
  });

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextMarginMm({
      side,
      key: event.key,
      shiftKey: event.shiftKey,
      valueMm,
      maxMm,
    });
    if (next === null) return;
    event.preventDefault();
    onMarginChange(side, next);
  };

  return (
    <Box
      {...sliderAria(label, valueMm, maxMm, orientation)}
      tabIndex={0}
      data-agent-id={`margin-${side}`}
      data-margin-mm={valueMm}
      {...drag}
      onKeyDown={onKeyDown}
      sx={markerSx(positionMm, spanMm, orientation)}
    >
      <MarkerTriangle orientation={orientation} />
    </Box>
  );
}

/** Shared props for the ruler surface and its markers. */
export interface MarginRulerProps {
  labels: ResumePdfMarginLabels;
  margins: PageMargins;
  pageWidthMm: number;
  scale: number;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}

interface MarkerPairProps {
  labels: ResumePdfMarginLabels;
  margins: PageMargins;
  spanMm: number;
  scale: number;
  orientation: MarginMarkerOrientation;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}

/**
 * The two draggable margin markers. Each side's max is derived by
 * asking `clampMarginMm` for an oversized value, which yields the
 * rounded max that preserves MIN_CONTENT_MM against the other side.
 */
export function MarginMarkers(props: MarkerPairProps) {
  const { labels, margins, spanMm, scale, orientation, onMarginChange } = props;
  const [startSide, endSide] =
    orientation === 'vertical'
      ? (['top', 'bottom'] as const)
      : (['left', 'right'] as const);
  const startLabel =
    orientation === 'vertical' ? labels.topMargin : labels.leftMargin;
  const endLabel =
    orientation === 'vertical' ? labels.bottomMargin : labels.rightMargin;
  const startMm = orientation === 'vertical' ? margins.topMm : margins.leftMm;
  const endMm = orientation === 'vertical' ? margins.bottomMm : margins.rightMm;
  const maxStartMm = clampMarginMm(spanMm, spanMm, endMm);
  const maxEndMm = clampMarginMm(spanMm, spanMm, startMm);
  return (
    <>
      <MarginMarker
        side={startSide}
        valueMm={startMm}
        maxMm={maxStartMm}
        positionMm={startMm}
        spanMm={spanMm}
        scale={scale}
        orientation={orientation}
        label={startLabel}
        onMarginChange={onMarginChange}
      />
      <MarginMarker
        side={endSide}
        valueMm={endMm}
        maxMm={maxEndMm}
        positionMm={spanMm - endMm}
        spanMm={spanMm}
        scale={scale}
        orientation={orientation}
        label={endLabel}
        onMarginChange={onMarginChange}
      />
    </>
  );
}
