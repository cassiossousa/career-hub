import { renderHook } from '@testing-library/react';
import { act } from 'react';
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  clampMarginMm,
  defaultMarginsForMode,
  effectiveMargins,
  MIN_CONTENT_MM,
  MM_PER_PX,
  marginAtClientX,
  marginAtClientY,
  nextMarginMm,
  pageHeightMm,
  pageWidthMm,
  percentOf,
  pxDeltaToMm,
  rulerTicks,
  usePageMargins,
} from './pageMargins';
import type { ResumePdfViewerMode } from './types';

const MULTI_PAGE: ResumePdfViewerMode = 'multi-page';
const ONE_PAGE: ResumePdfViewerMode = 'one-page';

describe('pageMargins constants', () => {
  it('converts px to mm at 96dpi', () => {
    expect(MM_PER_PX).toBeCloseTo(25.4 / 96, 10);
    expect(pxDeltaToMm(96, 1)).toBeCloseTo(25.4, 5);
    expect(pxDeltaToMm(96, 2)).toBeCloseTo(12.7, 5);
  });
});

describe('defaultMarginsForMode', () => {
  it('uses the A4 14mm padding for paged mode', () => {
    expect(defaultMarginsForMode(MULTI_PAGE)).toEqual({
      leftMm: 14,
      rightMm: 14,
      topMm: 14,
      bottomMm: 14,
    });
  });

  it('uses a narrower default for the fluid one-page mode', () => {
    expect(defaultMarginsForMode(ONE_PAGE)).toEqual({
      leftMm: 8,
      rightMm: 8,
      topMm: 8,
      bottomMm: 8,
    });
  });
});

describe('pageWidthMm', () => {
  it('is always A4 width for paged mode', () => {
    expect(pageWidthMm(MULTI_PAGE, 0)).toBe(A4_WIDTH_MM);
    expect(pageWidthMm(MULTI_PAGE, 500)).toBe(A4_WIDTH_MM);
  });

  it('derives continuous width from the container px width', () => {
    expect(pageWidthMm(ONE_PAGE, 0)).toBe(0);
    expect(pageWidthMm(ONE_PAGE, 96)).toBeCloseTo(25.4, 5);
    expect(pageWidthMm(ONE_PAGE, 960)).toBeCloseTo(254, 5);
  });
});

describe('pageHeightMm', () => {
  it('is always A4 height for paged mode', () => {
    expect(pageHeightMm(MULTI_PAGE)).toBe(A4_HEIGHT_MM);
    expect(pageHeightMm(MULTI_PAGE)).toBe(297);
  });

  it('is 0 for the fluid one-page mode (dynamic height)', () => {
    expect(pageHeightMm(ONE_PAGE)).toBe(0);
  });
});

describe('clampMarginMm', () => {
  it('clamps below zero to 0', () => {
    expect(clampMarginMm(A4_WIDTH_MM, -5, 14)).toBe(0);
  });

  it('clamps above the content-preserving maximum', () => {
    // 210 - 60 (min content) - 14 (other side) = 136
    expect(clampMarginMm(A4_WIDTH_MM, 200, 14)).toBe(136);
    expect(clampMarginMm(A4_WIDTH_MM, 200, 14)).toBe(136);
  });

  it('reserves MIN_CONTENT_MM of content width', () => {
    const maxLeft = A4_WIDTH_MM - MIN_CONTENT_MM - 14;
    expect(clampMarginMm(A4_WIDTH_MM, 500, 14)).toBe(maxLeft);
  });

  it('snaps values to 0.5mm steps', () => {
    expect(clampMarginMm(A4_WIDTH_MM, 10.26, 14)).toBe(10.5);
    expect(clampMarginMm(A4_WIDTH_MM, 10.2, 14)).toBe(10);
    expect(clampMarginMm(A4_WIDTH_MM, 10.24, 14)).toBe(10);
  });

  it('never lets the two margins squeeze content below the minimum', () => {
    const left = clampMarginMm(A4_WIDTH_MM, 120, 14);
    const right = clampMarginMm(A4_WIDTH_MM, 120, left);
    expect(left + right).toBeLessThanOrEqual(A4_WIDTH_MM - MIN_CONTENT_MM);
  });
});

describe('effectiveMargins', () => {
  it('returns margins unchanged when they fit', () => {
    const margins = { leftMm: 20, rightMm: 30, topMm: 10, bottomMm: 15 };
    expect(effectiveMargins(margins, A4_WIDTH_MM, A4_HEIGHT_MM)).toEqual(
      margins,
    );
  });

  it('clamps both sides against a narrow page', () => {
    const clamped = effectiveMargins(
      { leftMm: 40, rightMm: 40, topMm: 10, bottomMm: 10 },
      120,
      A4_HEIGHT_MM,
    );
    expect(clamped.leftMm + clamped.rightMm).toBeLessThanOrEqual(
      120 - MIN_CONTENT_MM,
    );
    expect(clamped.leftMm).toBeGreaterThan(0);
    expect(clamped.rightMm).toBeGreaterThan(0);
  });

  it('clamps top/bottom against the page height when known', () => {
    const clamped = effectiveMargins(
      { leftMm: 14, rightMm: 14, topMm: 200, bottomMm: 200 },
      A4_WIDTH_MM,
      A4_HEIGHT_MM,
    );
    // 297 - 60 (min content) - 200 (other side) = 37
    expect(clamped.topMm).toBe(37);
    expect(clamped.bottomMm).toBe(37);
  });

  it('leaves vertical margins untouched when height is unknown', () => {
    const margins = { leftMm: 20, rightMm: 30, topMm: 200, bottomMm: 200 };
    expect(effectiveMargins(margins, A4_WIDTH_MM, 0)).toEqual(margins);
  });
});

describe('usePageMargins', () => {
  it('starts at the mode defaults', () => {
    const { result } = renderHook(() => usePageMargins(MULTI_PAGE));
    expect(result.current.margins).toEqual({
      leftMm: 14,
      rightMm: 14,
      topMm: 14,
      bottomMm: 14,
    });
  });

  it('updates one side clamped to the page width', () => {
    const { result } = renderHook(() => usePageMargins(MULTI_PAGE));
    act(() => {
      result.current.setMargin('left', 30, A4_WIDTH_MM);
    });
    expect(result.current.margins).toEqual({
      leftMm: 30,
      rightMm: 14,
      topMm: 14,
      bottomMm: 14,
    });

    act(() => {
      result.current.setMargin('left', 500, A4_WIDTH_MM);
    });
    expect(result.current.margins.leftMm).toBe(
      A4_WIDTH_MM - MIN_CONTENT_MM - 14,
    );
    expect(result.current.margins.rightMm).toBe(14);
  });

  it('clamps against the opposite side when it is larger', () => {
    const { result } = renderHook(() => usePageMargins(MULTI_PAGE));
    act(() => {
      result.current.setMargin('right', 100, A4_WIDTH_MM);
      result.current.setMargin('left', 100, A4_WIDTH_MM);
    });
    expect(result.current.margins.leftMm + result.current.margins.rightMm).toBe(
      A4_WIDTH_MM - MIN_CONTENT_MM,
    );
  });

  it('updates top/bottom clamped to the page height', () => {
    const { result } = renderHook(() => usePageMargins(MULTI_PAGE));
    act(() => {
      result.current.setMargin('top', 40, A4_HEIGHT_MM);
    });
    expect(result.current.margins.topMm).toBe(40);
    expect(result.current.margins.bottomMm).toBe(14);

    act(() => {
      result.current.setMargin('bottom', 500, A4_HEIGHT_MM);
    });
    // 297 - 60 - 40 = 197
    expect(result.current.margins.bottomMm).toBe(197);
    expect(result.current.margins.topMm).toBe(40);
  });

  it('resetMargins restores the defaults', () => {
    const { result } = renderHook(() => usePageMargins(MULTI_PAGE));
    act(() => {
      result.current.setMargin('left', 50, A4_WIDTH_MM);
      result.current.setMargin('top', 50, A4_HEIGHT_MM);
    });
    act(() => {
      result.current.resetMargins();
    });
    expect(result.current.margins).toEqual({
      leftMm: 14,
      rightMm: 14,
      topMm: 14,
      bottomMm: 14,
    });
  });

  it('resets when the mode changes', () => {
    const { result, rerender } = renderHook<
      ReturnType<typeof usePageMargins>,
      { mode: ResumePdfViewerMode }
    >(({ mode }) => usePageMargins(mode), {
      initialProps: { mode: MULTI_PAGE },
    });
    act(() => {
      result.current.setMargin('left', 50, A4_WIDTH_MM);
    });
    rerender({ mode: ONE_PAGE });
    expect(result.current.margins).toEqual({
      leftMm: 8,
      rightMm: 8,
      topMm: 8,
      bottomMm: 8,
    });
  });
});

describe('rulerTicks', () => {
  it('emits a tick every 10mm with majors every 50mm', () => {
    const ticks = rulerTicks(100);
    expect(ticks).toHaveLength(11);
    expect(ticks[0]).toEqual({ mm: 0, major: true });
    expect(ticks[5]).toEqual({ mm: 50, major: true });
    expect(ticks[1]).toEqual({ mm: 10, major: false });
    expect(ticks.at(-1)).toEqual({ mm: 100, major: true });
  });

  it('stops at the last full step within the width', () => {
    const ticks = rulerTicks(105);
    expect(ticks.at(-1)).toEqual({ mm: 100, major: true });
    expect(rulerTicks(0)).toEqual([{ mm: 0, major: true }]);
  });
});

describe('percentOf', () => {
  it('maps a mm offset to a percentage of the width', () => {
    expect(percentOf(52.5, 210)).toBe(25);
    expect(percentOf(0, 210)).toBe(0);
    expect(percentOf(210, 210)).toBe(100);
  });

  it('returns 0 for an unmeasured width', () => {
    expect(percentOf(10, 0)).toBe(0);
  });
});

describe('nextMarginMm', () => {
  const base = {
    side: 'left' as const,
    key: '',
    shiftKey: false,
    valueMm: 14,
    maxMm: 130,
  };

  it('steps 1mm on arrows and 10mm with shift', () => {
    expect(nextMarginMm({ ...base, key: 'ArrowRight' })).toBe(15);
    expect(nextMarginMm({ ...base, key: 'ArrowRight', shiftKey: true })).toBe(
      24,
    );
    expect(nextMarginMm({ ...base, key: 'ArrowLeft' })).toBe(13);
    expect(nextMarginMm({ ...base, key: 'ArrowLeft', shiftKey: true })).toBe(4);
  });

  it('mirrors arrow direction for the right marker', () => {
    expect(nextMarginMm({ ...base, side: 'right', key: 'ArrowRight' })).toBe(
      13,
    );
    expect(nextMarginMm({ ...base, side: 'right', key: 'ArrowLeft' })).toBe(15);
  });

  it('uses vertical arrows for top/bottom markers', () => {
    const vertical = { ...base, side: 'top' as const, valueMm: 14 };
    expect(nextMarginMm({ ...vertical, key: 'ArrowDown' })).toBe(15);
    expect(nextMarginMm({ ...vertical, key: 'ArrowUp' })).toBe(13);
    expect(
      nextMarginMm({ ...vertical, key: 'ArrowDown', shiftKey: true }),
    ).toBe(24);
    // Horizontal arrows do not move vertical markers.
    expect(nextMarginMm({ ...vertical, key: 'ArrowRight' })).toBeNull();

    const bottom = { ...base, side: 'bottom' as const, valueMm: 20 };
    // Bottom margin grows upward: ArrowUp increases it.
    expect(nextMarginMm({ ...bottom, key: 'ArrowUp' })).toBe(21);
    expect(nextMarginMm({ ...bottom, key: 'ArrowDown' })).toBe(19);
  });

  it('jumps to the bounds on Home/End', () => {
    expect(nextMarginMm({ ...base, key: 'Home' })).toBe(0);
    expect(nextMarginMm({ ...base, key: 'End' })).toBe(130);
  });

  it('returns null for unmapped keys', () => {
    expect(nextMarginMm({ ...base, key: 'a' })).toBeNull();
    expect(nextMarginMm({ ...base, key: 'Enter' })).toBeNull();
  });
});

describe('marginAtClientX', () => {
  it('sets the left margin for taps left of center', () => {
    // 105px of 420px = 25% of 210mm = 52.5mm
    expect(marginAtClientX(105, 0, 420, A4_WIDTH_MM)).toEqual({
      side: 'left',
      valueMm: 52.5,
    });
  });

  it('sets the right margin for taps right of center', () => {
    // Tap at 75% -> right margin = 25% of 210mm = 52.5mm
    expect(marginAtClientX(315, 0, 420, A4_WIDTH_MM)).toEqual({
      side: 'right',
      valueMm: 52.5,
    });
  });

  it('accounts for the ruler offset and returns null without width', () => {
    // (205-100)/400 of 210mm = 55.125mm -> left of center
    expect(marginAtClientX(205, 100, 400, A4_WIDTH_MM)).toEqual({
      side: 'left',
      valueMm: 55.125,
    });
    expect(marginAtClientX(105, 0, 0, A4_WIDTH_MM)).toBeNull();
  });
});

describe('marginAtClientY', () => {
  it('sets the top margin for taps above center', () => {
    // 74.25px of 297px = 25% of 297mm = 74.25mm
    expect(marginAtClientY(74.25, 0, 297, A4_HEIGHT_MM)).toEqual({
      side: 'top',
      valueMm: 74.25,
    });
  });

  it('sets the bottom margin for taps below center', () => {
    // Tap at 75% down -> bottom margin = 25% of 297mm = 74.25mm
    expect(marginAtClientY(222.75, 0, 297, A4_HEIGHT_MM)).toEqual({
      side: 'bottom',
      valueMm: 74.25,
    });
  });

  it('accounts for the ruler offset and returns null without height', () => {
    expect(marginAtClientY(200, 100, 400, A4_HEIGHT_MM)).toEqual({
      side: 'top',
      valueMm: 74.25,
    });
    expect(marginAtClientY(100, 0, 0, A4_HEIGHT_MM)).toBeNull();
  });
});
