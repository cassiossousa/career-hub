import { Box } from '@mui/material';
import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import {
  clampMarginMm,
  nextMarginMm,
  type PageMarginSide,
  type PageMargins,
  percentOf,
  pxDeltaToMm,
} from './pageMargins';
import type { ResumePdfMarginLabels } from './types';

const MARKER_HIT_PX = 44;
const TAP_SLOP_PX = 4;

interface DragState {
  startClientX: number;
  startMm: number;
  moved: boolean;
}

function useMarkerDrag({
  side,
  valueMm,
  scale,
  onMarginChange,
}: {
  side: PageMarginSide;
  valueMm: number;
  scale: number;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}) {
  const dragRef = useRef<DragState | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Touch/pen report button 0; jsdom's synthetic events leave it
    // undefined, so only reject when a real non-primary button is seen.
    if (typeof event.button === 'number' && event.button !== 0) return;
    event.stopPropagation();
    dragRef.current = {
      startClientX: event.clientX,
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
    const deltaPx = event.clientX - drag.startClientX;
    if (Math.abs(deltaPx) > TAP_SLOP_PX) drag.moved = true;
    if (drag.moved) {
      onMarginChange(side, drag.startMm + pxDeltaToMm(deltaPx, scale));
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

function MarkerTriangle() {
  return <Box component="span" aria-hidden sx={TRIANGLE_SX} />;
}

function markerSx(positionMm: number, widthMm: number) {
  return {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: `${percentOf(positionMm, widthMm)}%`,
    width: MARKER_HIT_PX,
    transform: 'translateX(-50%)',
    display: 'flex',
    justifyContent: 'center',
    cursor: 'ew-resize',
    touchAction: 'none',
    '&:focus-visible': {
      outline: '2px solid',
      outlineColor: 'primary.main',
      outlineOffset: -2,
    },
  } as const;
}

function sliderAria(
  label: string,
  valueMm: number,
  maxMm: number,
): Record<string, string | number> {
  return {
    role: 'slider',
    'aria-label': label,
    'aria-orientation': 'horizontal',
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
  /** Marker x position in mm from the ruler's left edge. */
  positionMm: number;
  widthMm: number;
  scale: number;
  label: string;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}

function MarginMarker(props: MarginMarkerProps) {
  const {
    side,
    valueMm,
    maxMm,
    positionMm,
    widthMm,
    scale,
    label,
    onMarginChange,
  } = props;
  const drag = useMarkerDrag({ side, valueMm, scale, onMarginChange });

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
      {...sliderAria(label, valueMm, maxMm)}
      tabIndex={0}
      data-agent-id={`margin-${side}`}
      data-margin-mm={valueMm}
      {...drag}
      onKeyDown={onKeyDown}
      sx={markerSx(positionMm, widthMm)}
    >
      <MarkerTriangle />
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

/**
 * The two draggable margin markers. Each side's max is derived by
 * asking `clampMarginMm` for an oversized value, which yields the
 * rounded max that preserves MIN_CONTENT_MM against the other side.
 */
export function MarginMarkers(props: MarginRulerProps) {
  const { labels, margins, pageWidthMm, scale, onMarginChange } = props;
  const maxLeftMm = clampMarginMm(pageWidthMm, pageWidthMm, margins.rightMm);
  const maxRightMm = clampMarginMm(pageWidthMm, pageWidthMm, margins.leftMm);
  return (
    <>
      <MarginMarker
        side="left"
        valueMm={margins.leftMm}
        maxMm={maxLeftMm}
        positionMm={margins.leftMm}
        widthMm={pageWidthMm}
        scale={scale}
        label={labels.leftMargin}
        onMarginChange={onMarginChange}
      />
      <MarginMarker
        side="right"
        valueMm={margins.rightMm}
        maxMm={maxRightMm}
        positionMm={pageWidthMm - margins.rightMm}
        widthMm={pageWidthMm}
        scale={scale}
        label={labels.rightMargin}
        onMarginChange={onMarginChange}
      />
    </>
  );
}
