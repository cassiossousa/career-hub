import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { act, type ReactNode } from 'react';
import type { ResumePdfZoomLabels } from './types';
import { ViewerChrome } from './ViewerChrome';

const ZOOM_LABELS: ResumePdfZoomLabels = {
  group: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Fit width',
};

const SCALE_ATTR = 'data-pdf-scale';

function renderViewer(children?: ReactNode) {
  render(
    <ViewerChrome zoomLabels={ZOOM_LABELS}>
      {children ?? <p>Body</p>}
    </ViewerChrome>,
  );
  const surface = document.querySelector(`[${SCALE_ATTR}]`);
  // scroll container is the surface's parent.
  return surface?.parentElement as HTMLElement;
}

function scaleAttr() {
  return document.querySelector(`[${SCALE_ATTR}]`)?.getAttribute(SCALE_ATTR);
}

// jsdom has no PointerEvent; dispatch a generic Event carrying the
// pointer props the gesture handlers read.
function firePointer(
  node: HTMLElement,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  props: Record<string, number>,
) {
  const event = new Event(type);
  Object.assign(event, props);
  act(() => {
    node.dispatchEvent(event);
  });
}

describe('pdf zoom gestures', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('zooms in on ctrl+wheel and ignores plain wheel', () => {
    const node = renderViewer();

    fireEvent.wheel(node, { deltaY: 120 });
    expect(scaleAttr()).toBe('1');

    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });
    expect(Number(scaleAttr())).toBeGreaterThan(1);
  });

  it('zooms out on cmd+wheel', () => {
    const node = renderViewer();

    fireEvent.wheel(node, { metaKey: true, deltaY: 120 });

    expect(Number(scaleAttr())).toBeLessThan(1);
  });

  it('accepts line-mode wheel deltas', () => {
    const node = renderViewer();

    fireEvent.wheel(node, {
      ctrlKey: true,
      deltaY: -6,
      deltaMode: 1,
    });

    expect(Number(scaleAttr())).toBeGreaterThan(1);
  });

  it('stops zooming once the scale hits the clamp', () => {
    const node = renderViewer();

    for (let i = 0; i < 30; i += 1) {
      fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });
    }
    const atMax = scaleAttr();
    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });

    expect(scaleAttr()).toBe(atMax);
    expect(Number(atMax)).toBe(4);
  });

  it('zooms via keyboard when the document surface is focused', () => {
    const node = renderViewer();
    node.focus();
    expect(document.activeElement).toBe(node);

    fireEvent.keyDown(node, { key: '+' });
    expect(scaleAttr()).toBe('1.25');

    fireEvent.keyDown(node, { key: '-' });
    expect(scaleAttr()).toBe('1');

    fireEvent.keyDown(node, { key: '0', ctrlKey: true });
    expect(scaleAttr()).toBe('1');
  });

  it('zooms with = and ignores unmodified 0 and out-of-viewer keys', () => {
    const node = renderViewer();
    node.focus();

    fireEvent.keyDown(node, { key: '=' });
    expect(scaleAttr()).toBe('1.25');

    fireEvent.keyDown(node, { key: '0' });
    expect(scaleAttr()).toBe('1.25');

    node.blur();
    fireEvent.keyDown(node, { key: '+' });
    expect(scaleAttr()).toBe('1.25');
  });

  it('ignores keyboard shortcuts originating in form fields', () => {
    const node = renderViewer(
      <>
        <input aria-label="field" />
        <select aria-label="choice">
          <option value="a">A</option>
        </select>
        <p>Body</p>
      </>,
    );
    for (const name of ['field', 'choice']) {
      const field = screen.getByLabelText(name);
      field.focus();
      fireEvent.keyDown(field, { key: '+' });
      expect(scaleAttr()).toBe('1');
    }
    expect(node).toBeTruthy();
  });
});

describe('pdf zoom pointer gestures', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('cancels an in-flight pinch on pointercancel', () => {
    const node = renderViewer();

    firePointer(node, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
    firePointer(node, 'pointerdown', {
      pointerId: 2,
      clientX: 100,
      clientY: 0,
    });
    firePointer(node, 'pointercancel', { pointerId: 2 });
    firePointer(node, 'pointermove', {
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    });

    expect(scaleAttr()).toBe('1');
    expect(node.style.touchAction).not.toBe('none');
  });

  it('detaches gesture listeners on unmount', () => {
    const removeListener = jest.spyOn(
      HTMLElement.prototype,
      'removeEventListener',
    );
    const { unmount } = render(
      <ViewerChrome zoomLabels={ZOOM_LABELS}>
        <p>Body</p>
      </ViewerChrome>,
    );

    unmount();

    const removed = removeListener.mock.calls.map(([type]) => type);
    for (const type of [
      'wheel',
      'pointerdown',
      'pointermove',
      'pointerup',
      'pointercancel',
    ]) {
      expect(removed).toContain(type);
    }
  });

  it('ignores pinch moves that do not change finger distance', () => {
    const node = renderViewer();

    firePointer(node, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
    firePointer(node, 'pointerdown', {
      pointerId: 2,
      clientX: 100,
      clientY: 0,
    });
    firePointer(node, 'pointermove', {
      pointerId: 2,
      clientX: 100,
      clientY: 0,
    });

    expect(scaleAttr()).toBe('1');
  });

  it('compensates scroll position around the wheel cursor', () => {
    const node = renderViewer();

    fireEvent.wheel(node, {
      ctrlKey: true,
      deltaY: -120,
      clientX: 50,
      clientY: 100,
    });

    expect(node.scrollTop).toBeGreaterThan(0);
  });

  it('pinches to zoom with two pointers and restores touch-action', () => {
    const node = renderViewer();

    firePointer(node, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
    firePointer(node, 'pointerdown', {
      pointerId: 2,
      clientX: 100,
      clientY: 0,
    });
    expect(node.style.touchAction).toBe('none');

    firePointer(node, 'pointermove', {
      pointerId: 2,
      clientX: 200,
      clientY: 0,
    });
    expect(scaleAttr()).toBe('2');

    firePointer(node, 'pointerup', { pointerId: 1 });
    firePointer(node, 'pointerup', { pointerId: 2 });
    expect(node.style.touchAction).not.toBe('none');
  });

  it('ignores stray pointer moves outside a pinch', () => {
    const node = renderViewer();

    firePointer(node, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
    firePointer(node, 'pointermove', { pointerId: 1, clientX: 50, clientY: 0 });
    firePointer(node, 'pointermove', { pointerId: 99, clientX: 0, clientY: 0 });

    expect(scaleAttr()).toBe('1');
  });

  it('does not attach gesture listeners when zoom labels are absent', () => {
    render(
      <ViewerChrome>
        <p>Body</p>
      </ViewerChrome>,
    );
    const surface = document.querySelector(`[${SCALE_ATTR}]`);
    const node = surface?.parentElement as HTMLElement;

    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });
    fireEvent.keyDown(node, { key: '+' });

    expect(scaleAttr()).toBe('1');
  });
});
