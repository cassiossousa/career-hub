import { Box, Typography } from '@mui/material';
import { type PointerEvent, type ReactNode, useRef } from 'react';
import { MarginMarkers, type MarginRulerProps } from './MarginMarker';
import {
  marginAtClientX,
  type PageMarginSide,
  percentOf,
  type RulerTick,
  rulerTicks,
} from './pageMargins';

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

function tickSx(tick: RulerTick, widthMm: number) {
  return {
    position: 'absolute',
    left: `${percentOf(tick.mm, widthMm)}%`,
    bottom: 0,
    width: '1px',
    height: tick.major ? 10 : 5,
    bgcolor: 'divider',
  } as const;
}

function RulerTickMarks({
  ticks,
  widthMm,
}: {
  ticks: RulerTick[];
  widthMm: number;
}) {
  return (
    <>
      {ticks.map((tick) => (
        <Box key={tick.mm} aria-hidden sx={tickSx(tick, widthMm)} />
      ))}
    </>
  );
}

function tickLabelSx(mm: number, widthMm: number) {
  return {
    position: 'absolute',
    left: `${percentOf(mm, widthMm)}%`,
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
  widthMm,
}: {
  ticks: RulerTick[];
  widthMm: number;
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
            sx={tickLabelSx(tick.mm, widthMm)}
          >
            {tick.mm}
          </Typography>
        ))}
    </>
  );
}

interface TapState {
  clientX: number;
  moved: boolean;
}

/**
 * Tap-to-margin handlers for the ruler surface: a press/release within
 * TAP_SLOP_PX converts the x position into the nearer margin.
 */
function useRulerTap(
  rulerRef: { current: HTMLDivElement | null },
  pageWidthMm: number,
  onMarginChange: (side: PageMarginSide, valueMm: number) => void,
) {
  const tapRef = useRef<TapState | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    tapRef.current = { clientX: event.clientX, moved: false };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const tap = tapRef.current;
    if (tap && Math.abs(event.clientX - tap.clientX) > TAP_SLOP_PX) {
      tap.moved = true;
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const tap = tapRef.current;
    tapRef.current = null;
    const ruler = rulerRef.current;
    if (!tap || tap.moved || !ruler) return;
    const rect = ruler.getBoundingClientRect();
    const next = marginAtClientX(
      event.clientX,
      rect.left,
      rect.width,
      pageWidthMm,
    );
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
  groupLabel,
  pageWidthMm,
  onMarginChange,
  children,
}: {
  groupLabel: string;
  pageWidthMm: number;
  onMarginChange: (side: PageMarginSide, valueMm: number) => void;
  children: ReactNode;
}) {
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } =
    useRulerTap(rulerRef, pageWidthMm, onMarginChange);

  return (
    <Box
      ref={rulerRef}
      role="group"
      aria-label={groupLabel}
      data-agent-id="margin-ruler"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      sx={RULER_SX}
    >
      {children}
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
export function MarginRuler(props: MarginRulerProps) {
  const { labels, margins, pageWidthMm, scale, onMarginChange } = props;
  const ticks = rulerTicks(pageWidthMm);
  if (pageWidthMm <= 0) return null;
  return (
    <RulerSurface
      groupLabel={labels.group}
      pageWidthMm={pageWidthMm}
      onMarginChange={onMarginChange}
    >
      <RulerTickMarks ticks={ticks} widthMm={pageWidthMm} />
      <RulerTickLabels ticks={ticks} widthMm={pageWidthMm} />
      <MarginMarkers
        labels={labels}
        margins={margins}
        pageWidthMm={pageWidthMm}
        scale={scale}
        onMarginChange={onMarginChange}
      />
    </RulerSurface>
  );
}
