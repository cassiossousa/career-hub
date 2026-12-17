import { Box, Typography } from '@mui/material';
import { type KeyboardEvent, type PointerEvent, useMemo, useRef } from 'react';
import {
  clampMarginMm,
  type PageMarginSide,
  type PageMargins,
  pxDeltaToMm,
} from './pageMargins';
import type { ResumePdfMarginLabels } from './types';

const RULER_HEIGHT_PX = 28;
const MARKER_HIT_PX = 44;
const KEYBOARD_STEP_MM = 1;
const KEYBOARD_STEP_LARGE_MM = 10;
const TAP_SLOP_PX = 4;
const TICK_STEP_MM = 10;
const MAJOR_TICK_STEP_MM = 50;

interface RulerTick {
  mm: number;
  major: boolean;
}

function rulerTicks(widthMm: number): RulerTick[] {
  const ticks: RulerTick[] = [];
  for (let mm = 0; mm <= widthMm + 0.001; mm += TICK_STEP_MM) {
    ticks.push({ mm, major: mm % MAJOR_TICK_STEP_MM === 0 });
  }
  return ticks;
}

function percentOf(mm: number, widthMm: number): number {
  return widthMm > 0 ? (mm / widthMm) * 100 : 0;
}

interface DragState {
  startClientX: number;
  startMm: number;
  moved: boolean;
}

function MarkerTriangle() {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        width: 0,
        height: 0,
        mt: '2px',
        borderLeft: '5px solid transparent',
        borderRight: '5px solid transparent',
        borderTop: '6px solid',
        borderTopColor: 'text.secondary',
      }}
    />
  );
}

function MarginMarker({
  side,
  valueMm,
  maxMm,
  positionMm,
  widthMm,
  scale,
  label,
  onMarginChange,
}: {
  side: PageMarginSide;
  valueMm: number;
  maxMm: number;
  /** Marker x position in mm from the ruler's left edge. */
  positionMm: number;
  widthMm: number;
  scale: number;
  label: string;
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

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Left marker: ArrowRight grows the left margin; right marker mirrors.
    const direction = side === 'left' ? 1 : -1;
    const step = event.shiftKey ? KEYBOARD_STEP_LARGE_MM : KEYBOARD_STEP_MM;
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = valueMm + direction * step;
    else if (event.key === 'ArrowLeft') next = valueMm - direction * step;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = maxMm;
    if (next === null) return;
    event.preventDefault();
    onMarginChange(side, next);
  };

  return (
    <Box
      role="slider"
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={maxMm}
      aria-valuenow={valueMm}
      aria-valuetext={`${valueMm} mm`}
      tabIndex={0}
      data-agent-id={`margin-${side}`}
      data-margin-mm={valueMm}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
      sx={{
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
      }}
    >
      <MarkerTriangle />
    </Box>
  );
}

/**
 * Word-style horizontal ruler for the resume page: tick marks plus two
 * draggable margin markers. Lives inside the zoom surface so it aligns
 * with and scrolls/zooms alongside the page. Dragging a marker, tapping
 * the ruler (single-pointer alternative), or using arrow keys all update
 * the same margins; printing hides it via the print global styles.
 */
export function MarginRuler({
  labels,
  margins,
  pageWidthMm,
  scale,
  onMarginChange,
}: {
  labels: ResumePdfMarginLabels;
  margins: PageMargins;
  pageWidthMm: number;
  scale: number;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}) {
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const tapRef = useRef<{ clientX: number; moved: boolean } | null>(null);

  const ticks = useMemo(() => rulerTicks(pageWidthMm), [pageWidthMm]);
  if (pageWidthMm <= 0) return null;

  // Asking clampMarginMm for an oversized value yields the rounded max.
  const maxFor = (side: PageMarginSide) => {
    const otherMm = side === 'left' ? margins.rightMm : margins.leftMm;
    return clampMarginMm(pageWidthMm, pageWidthMm, otherMm);
  };

  const onRulerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    tapRef.current = { clientX: event.clientX, moved: false };
  };

  const onRulerPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const tap = tapRef.current;
    if (tap && Math.abs(event.clientX - tap.clientX) > TAP_SLOP_PX) {
      tap.moved = true;
    }
  };

  const onRulerPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const tap = tapRef.current;
    tapRef.current = null;
    if (!tap || tap.moved) return;
    const ruler = rulerRef.current;
    if (!ruler) return;
    const rect = ruler.getBoundingClientRect();
    if (rect.width <= 0) return;
    const tapMm = ((event.clientX - rect.left) / rect.width) * pageWidthMm;
    const side: PageMarginSide = tapMm < pageWidthMm / 2 ? 'left' : 'right';
    onMarginChange(side, side === 'left' ? tapMm : pageWidthMm - tapMm);
  };

  const leftPositionMm = margins.leftMm;
  const rightPositionMm = pageWidthMm - margins.rightMm;

  return (
    <Box
      ref={rulerRef}
      role="group"
      aria-label={labels.group}
      data-agent-id="margin-ruler"
      onPointerDown={onRulerPointerDown}
      onPointerMove={onRulerPointerMove}
      onPointerUp={onRulerPointerUp}
      onPointerCancel={() => {
        tapRef.current = null;
      }}
      sx={{
        position: 'relative',
        height: RULER_HEIGHT_PX,
        mb: 1,
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'background.default',
        userSelect: 'none',
      }}
    >
      {ticks.map((tick) => (
        <Box
          key={tick.mm}
          aria-hidden
          sx={{
            position: 'absolute',
            left: `${percentOf(tick.mm, pageWidthMm)}%`,
            bottom: 0,
            width: '1px',
            height: tick.major ? 10 : 5,
            bgcolor: 'divider',
          }}
        />
      ))}
      {ticks
        .filter((tick) => tick.major)
        .map((tick) => (
          <Typography
            key={`label-${tick.mm}`}
            aria-hidden
            variant="caption"
            sx={{
              position: 'absolute',
              left: `${percentOf(tick.mm, pageWidthMm)}%`,
              top: 1,
              transform: 'translateX(-50%)',
              fontSize: 9,
              lineHeight: 1,
              color: 'text.disabled',
              pointerEvents: 'none',
            }}
          >
            {tick.mm}
          </Typography>
        ))}
      <MarginMarker
        side="left"
        valueMm={margins.leftMm}
        maxMm={maxFor('left')}
        positionMm={leftPositionMm}
        widthMm={pageWidthMm}
        scale={scale}
        label={labels.leftMargin}
        onMarginChange={onMarginChange}
      />
      <MarginMarker
        side="right"
        valueMm={margins.rightMm}
        maxMm={maxFor('right')}
        positionMm={rightPositionMm}
        widthMm={pageWidthMm}
        scale={scale}
        label={labels.rightMargin}
        onMarginChange={onMarginChange}
      />
    </Box>
  );
}
