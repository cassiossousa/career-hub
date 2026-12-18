import { Box, Typography } from '@mui/material';
import { type PointerEvent, type ReactNode, useRef } from 'react';
import {
  type MarginMarkerOrientation,
  MarginMarkers,
  type MarginRulerProps,
} from './MarginMarker';
import {
  marginAtClientX,
  marginAtClientY,
  type PageMarginSide,
  percentOf,
  type RulerTick,
  rulerTicks,
} from './pageMargins';
import type { ResumePdfMarginLabels } from './types';

const RULER_HEIGHT_PX = 28;
const TAP_SLOP_PX = 4;

const RULER_SX = {
  position: 'relative',
  height: RULER_HEIGHT_PX,
  mb: 1,
  borderBottom: 1,
  borderColor: 'divider',
  bgcolor: 'background.default',
  userSelect: 'none',
} as const;

function verticalRulerSx(spanMm: number) {
  return {
    position: 'relative',
    width: RULER_HEIGHT_PX,
    height: `${spanMm}mm`,
    mr: 1,
    borderRight: 1,
    borderColor: 'divider',
    bgcolor: 'background.default',
    userSelect: 'none',
  } as const;
}

function tickSx(
  tick: RulerTick,
  spanMm: number,
  orientation: MarginMarkerOrientation,
) {
  if (orientation === 'vertical') {
    return {
      position: 'absolute',
      top: `${percentOf(tick.mm, spanMm)}%`,
      left: 0,
      height: '1px',
      width: tick.major ? 10 : 5,
      bgcolor: 'divider',
    } as const;
  }
  return {
    position: 'absolute',
    left: `${percentOf(tick.mm, spanMm)}%`,
    bottom: 0,
    width: '1px',
    height: tick.major ? 10 : 5,
    bgcolor: 'divider',
  } as const;
}

function RulerTickMarks({
  ticks,
  spanMm,
  orientation,
}: {
  ticks: RulerTick[];
  spanMm: number;
  orientation: MarginMarkerOrientation;
}) {
  return (
    <>
      {ticks.map((tick) => (
        <Box key={tick.mm} aria-hidden sx={tickSx(tick, spanMm, orientation)} />
      ))}
    </>
  );
}

function tickLabelSx(
  mm: number,
  spanMm: number,
  orientation: MarginMarkerOrientation,
) {
  if (orientation === 'vertical') {
    return {
      position: 'absolute',
      top: `${percentOf(mm, spanMm)}%`,
      left: 2,
      transform: 'translateY(-50%) rotate(-90deg)',
      transformOrigin: 'left center',
      fontSize: 9,
      lineHeight: 1,
      color: 'text.disabled',
      pointerEvents: 'none',
      whiteSpace: 'nowrap',
    } as const;
  }
  return {
    position: 'absolute',
    left: `${percentOf(mm, spanMm)}%`,
    top: 1,
    transform: 'translateX(-50%)',
    fontSize: 9,
    lineHeight: 1,
    color: 'text.disabled',
    pointerEvents: 'none',
  } as const;
}

function RulerTickLabels({
  ticks,
  spanMm,
  orientation,
}: {
  ticks: RulerTick[];
  spanMm: number;
  orientation: MarginMarkerOrientation;
}) {
  return (
    <>
      {ticks
        .filter((tick) => tick.major)
        .map((tick) => (
          <Typography
            key={`label-${tick.mm}`}
            aria-hidden
            variant="caption"
            sx={tickLabelSx(tick.mm, spanMm, orientation)}
          >
            {tick.mm}
          </Typography>
        ))}
    </>
  );
}

interface TapState {
  client: number;
  moved: boolean;
}

function tapCoordinate(
  event: PointerEvent<HTMLDivElement>,
  orientation: MarginMarkerOrientation,
) {
  return orientation === 'vertical' ? event.clientY : event.clientX;
}

/**
 * Tap-to-margin handlers for the ruler surface: a press/release within
 * TAP_SLOP_PX converts the pointer position into the nearer margin.
 */
function useRulerTap(
  rulerRef: { current: HTMLDivElement | null },
  spanMm: number,
  orientation: MarginMarkerOrientation,
  onMarginChange: (side: PageMarginSide, valueMm: number) => void,
) {
  const tapRef = useRef<TapState | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    tapRef.current = {
      client: tapCoordinate(event, orientation),
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const tap = tapRef.current;
    if (
      tap &&
      Math.abs(tapCoordinate(event, orientation) - tap.client) > TAP_SLOP_PX
    ) {
      tap.moved = true;
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const tap = tapRef.current;
    tapRef.current = null;
    const ruler = rulerRef.current;
    if (!tap || tap.moved || !ruler) return;
    const rect = ruler.getBoundingClientRect();
    const next =
      orientation === 'vertical'
        ? marginAtClientY(event.clientY, rect.top, rect.height, spanMm)
        : marginAtClientX(event.clientX, rect.left, rect.width, spanMm);
    if (next !== null) onMarginChange(next.side, next.valueMm);
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: () => {
      tapRef.current = null;
    },
  };
}

function RulerSurface({
  orientation,
  groupLabel,
  spanMm,
  onMarginChange,
  children,
}: {
  orientation: MarginMarkerOrientation;
  groupLabel: string;
  spanMm: number;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
  children: ReactNode;
}) {
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } =
    useRulerTap(rulerRef, spanMm, orientation, onMarginChange);

  return (
    <Box
      ref={rulerRef}
      role="group"
      aria-label={groupLabel}
      data-agent-id={
        orientation === 'vertical' ? 'margin-ruler-vertical' : 'margin-ruler'
      }
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      sx={orientation === 'vertical' ? verticalRulerSx(spanMm) : RULER_SX}
    >
      {children}
    </Box>
  );
}

interface RulerContentProps {
  labels: ResumePdfMarginLabels;
  margins: MarginRulerProps['margins'];
  spanMm: number;
  scale: number;
  orientation: MarginMarkerOrientation;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}

function RulerContent({
  labels,
  margins,
  spanMm,
  scale,
  orientation,
  onMarginChange,
}: RulerContentProps) {
  const ticks = rulerTicks(spanMm);
  return (
    <>
      <RulerTickMarks ticks={ticks} spanMm={spanMm} orientation={orientation} />
      <RulerTickLabels
        ticks={ticks}
        spanMm={spanMm}
        orientation={orientation}
      />
      <MarginMarkers
        labels={labels}
        margins={margins}
        spanMm={spanMm}
        scale={scale}
        orientation={orientation}
        onMarginChange={onMarginChange}
      />
    </>
  );
}

/**
 * Word-style horizontal ruler for the resume page: tick marks plus two
 * draggable margin markers. Lives inside the zoom surface so it aligns
 * with and scrolls/zooms alongside the page. Dragging a marker, tapping
 * the ruler (single-pointer alternative), or using arrow keys all update
 * the same margins; printing hides it via the print global styles.
 */
export function MarginRuler(props: MarginRulerProps) {
  const { labels, margins, pageWidthMm, scale, onMarginChange } = props;
  if (pageWidthMm <= 0) return null;
  return (
    <RulerSurface
      orientation="horizontal"
      groupLabel={labels.group}
      spanMm={pageWidthMm}
      onMarginChange={onMarginChange}
    >
      <RulerContent
        labels={labels}
        margins={margins}
        spanMm={pageWidthMm}
        scale={scale}
        orientation="horizontal"
        onMarginChange={onMarginChange}
      />
    </RulerSurface>
  );
}

export interface VerticalMarginRulerProps {
  labels: ResumePdfMarginLabels;
  margins: MarginRulerProps['margins'];
  /** Page height in mm (A4 = 297 for paged mode; 0 renders nothing). */
  pageHeightMm: number;
  scale: number;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
}

/**
 * Vertical counterpart of `MarginRuler`: one A4-page-tall strip on the
 * left edge with draggable top/bottom margin markers. Paged mode only -
 * the continuous page has no fixed height.
 */
export function VerticalMarginRuler(props: VerticalMarginRulerProps) {
  const { labels, margins, pageHeightMm, scale, onMarginChange } = props;
  if (pageHeightMm <= 0) return null;
  return (
    <RulerSurface
      orientation="vertical"
      groupLabel={labels.verticalGroup}
      spanMm={pageHeightMm}
      onMarginChange={onMarginChange}
    >
      <RulerContent
        labels={labels}
        margins={margins}
        spanMm={pageHeightMm}
        scale={scale}
        orientation="vertical"
        onMarginChange={onMarginChange}
      />
    </RulerSurface>
  );
}
