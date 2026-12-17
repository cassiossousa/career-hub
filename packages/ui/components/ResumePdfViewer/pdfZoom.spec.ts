import { renderHook } from '@testing-library/react';
import { act } from 'react';
import {
  clampPdfZoom,
  PDF_ZOOM_MAX,
  PDF_ZOOM_MIN,
  usePdfZoom,
} from './pdfZoom';

const FIT_SCALE = 0.6;

describe('clampPdfZoom', () => {
  it('clamps below the minimum and above the maximum', () => {
    expect(clampPdfZoom(0)).toBe(PDF_ZOOM_MIN);
    expect(clampPdfZoom(99)).toBe(PDF_ZOOM_MAX);
    expect(clampPdfZoom(1)).toBe(1);
  });
});

describe('usePdfZoom', () => {
  it('starts in fit mode tracking the provided fit scale', () => {
    const { result } = renderHook(() => usePdfZoom(FIT_SCALE));

    expect(result.current.mode).toBe('fit');
    expect(result.current.scale).toBe(FIT_SCALE);
    expect(result.current.percent).toBe(60);
  });

  it('follows fitScale changes while in fit mode', () => {
    const { result, rerender } = renderHook(
      ({ fitScale }) => usePdfZoom(fitScale),
      { initialProps: { fitScale: FIT_SCALE } },
    );

    rerender({ fitScale: 0.8 });

    expect(result.current.scale).toBe(0.8);
    expect(result.current.mode).toBe('fit');
  });

  it('zoomIn snapshots the fit scale into manual mode and steps up', () => {
    const { result } = renderHook(() => usePdfZoom(FIT_SCALE));

    act(() => {
      result.current.zoomIn();
    });

    expect(result.current.mode).toBe('manual');
    expect(result.current.scale).toBeCloseTo(FIT_SCALE * 1.25);
    expect(result.current.scale).not.toBe(FIT_SCALE);
  });

  it('keeps stepping in manual mode and clamps at the maximum', () => {
    const { result } = renderHook(() => usePdfZoom(1));

    act(() => {
      for (let i = 0; i < 20; i += 1) result.current.zoomIn();
    });

    expect(result.current.scale).toBe(PDF_ZOOM_MAX);
    expect(result.current.percent).toBe(400);
  });

  it('zoomOut steps down and clamps at the minimum', () => {
    const { result } = renderHook(() => usePdfZoom(1));

    act(() => {
      for (let i = 0; i < 20; i += 1) result.current.zoomOut();
    });

    expect(result.current.scale).toBe(PDF_ZOOM_MIN);
    expect(result.current.percent).toBe(25);
  });

  it('zoomOut from fit mode zooms out relative to the fit scale', () => {
    const { result } = renderHook(() => usePdfZoom(FIT_SCALE));

    act(() => {
      result.current.zoomOut();
    });

    expect(result.current.mode).toBe('manual');
    expect(result.current.scale).toBeCloseTo(FIT_SCALE / 1.25);
  });

  it('resetFit returns to fit mode and tracks fitScale again', () => {
    const { result, rerender } = renderHook(
      ({ fitScale }) => usePdfZoom(fitScale),
      { initialProps: { fitScale: FIT_SCALE } },
    );

    act(() => {
      result.current.zoomIn();
    });
    act(() => {
      result.current.resetFit();
    });
    rerender({ fitScale: 0.9 });

    expect(result.current.mode).toBe('fit');
    expect(result.current.scale).toBe(0.9);
  });
});
