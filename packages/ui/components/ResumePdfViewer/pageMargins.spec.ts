import { act, renderHook } from '@testing-library/react';
import {
  A4_WIDTH_MM,
  clampMarginMm,
  defaultMarginsForMode,
  effectiveMargins,
  MIN_CONTENT_MM,
  MM_PER_PX,
  pageWidthMm,
  pxDeltaToMm,
  usePageMargins,
} from './pageMargins';
import type { ResumePdfViewerMode } from './types';

describe('pageMargins constants', () => {
  it('converts px to mm at 96dpi', () => {
    expect(MM_PER_PX).toBeCloseTo(25.4 / 96, 10);
    expect(pxDeltaToMm(96, 1)).toBeCloseTo(25.4, 5);
    expect(pxDeltaToMm(96, 2)).toBeCloseTo(12.7, 5);
  });
});

describe('defaultMarginsForMode', () => {
  it('uses the A4 14mm padding for paged mode', () => {
    expect(defaultMarginsForMode('multi-page')).toEqual({
      leftMm: 14,
      rightMm: 14,
    });
  });

  it('uses a narrower default for the fluid one-page mode', () => {
    expect(defaultMarginsForMode('one-page')).toEqual({
      leftMm: 8,
      rightMm: 8,
    });
  });
});

describe('pageWidthMm', () => {
  it('is always A4 width for paged mode', () => {
    expect(pageWidthMm('multi-page', 0)).toBe(A4_WIDTH_MM);
    expect(pageWidthMm('multi-page', 500)).toBe(A4_WIDTH_MM);
  });

  it('derives continuous width from the container px width', () => {
    expect(pageWidthMm('one-page', 0)).toBe(0);
    expect(pageWidthMm('one-page', 96)).toBeCloseTo(25.4, 5);
    expect(pageWidthMm('one-page', 960)).toBeCloseTo(254, 5);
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
    const margins = { leftMm: 20, rightMm: 30 };
    expect(effectiveMargins(margins, A4_WIDTH_MM)).toEqual(margins);
  });

  it('clamps both sides against a narrow page', () => {
    const clamped = effectiveMargins({ leftMm: 40, rightMm: 40 }, 120);
    expect(clamped.leftMm + clamped.rightMm).toBeLessThanOrEqual(
      120 - MIN_CONTENT_MM,
    );
    expect(clamped.leftMm).toBeGreaterThan(0);
    expect(clamped.rightMm).toBeGreaterThan(0);
  });
});

describe('usePageMargins', () => {
  it('starts at the mode defaults', () => {
    const { result } = renderHook(() => usePageMargins('multi-page'));
    expect(result.current.margins).toEqual({ leftMm: 14, rightMm: 14 });
  });

  it('updates one side clamped to the page width', () => {
    const { result } = renderHook(() => usePageMargins('multi-page'));
    act(() => {
      result.current.setMargin('left', 30, A4_WIDTH_MM);
    });
    expect(result.current.margins).toEqual({ leftMm: 30, rightMm: 14 });

    act(() => {
      result.current.setMargin('left', 500, A4_WIDTH_MM);
    });
    expect(result.current.margins.leftMm).toBe(
      A4_WIDTH_MM - MIN_CONTENT_MM - 14,
    );
    expect(result.current.margins.rightMm).toBe(14);
  });

  it('clamps against the opposite side when it is larger', () => {
    const { result } = renderHook(() => usePageMargins('multi-page'));
    act(() => {
      result.current.setMargin('right', 100, A4_WIDTH_MM);
      result.current.setMargin('left', 100, A4_WIDTH_MM);
    });
    expect(result.current.margins.leftMm + result.current.margins.rightMm).toBe(
      A4_WIDTH_MM - MIN_CONTENT_MM,
    );
  });

  it('resetMargins restores the defaults', () => {
    const { result } = renderHook(() => usePageMargins('multi-page'));
    act(() => {
      result.current.setMargin('left', 50, A4_WIDTH_MM);
    });
    act(() => {
      result.current.resetMargins();
    });
    expect(result.current.margins).toEqual({ leftMm: 14, rightMm: 14 });
  });

  it('resets when the mode changes', () => {
    const { result, rerender } = renderHook(
      ({ mode }: { mode: ResumePdfViewerMode }) => usePageMargins(mode),
      { initialProps: { mode: 'multi-page' } },
    );
    act(() => {
      result.current.setMargin('left', 50, A4_WIDTH_MM);
    });
    rerender({ mode: 'one-page' });
    expect(result.current.margins).toEqual({ leftMm: 8, rightMm: 8 });
  });
});
