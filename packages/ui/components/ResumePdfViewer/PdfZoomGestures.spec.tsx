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

function pinchStart(node: HTMLElement, spread = 100) {
  pinchBetween(node, { x: 0, y: 0 }, { x: spread, y: 0 });
}

function pinchBetween(
  node: HTMLElement,
  first: { x: number; y: number },
  second: { x: number; y: number },
) {
  firePointer(node, 'pointerdown', {
    pointerId: 1,
    clientX: first.x,
    clientY: first.y,
  });
  firePointer(node, 'pointerdown', {
    pointerId: 2,
    clientX: second.x,
    clientY: second.y,
  });
}

function pinchEnd(node: HTMLElement) {
  firePointer(node, 'pointerup', { pointerId: 1 });
  firePointer(node, 'pointerup', { pointerId: 2 });
}

function spreadPinch(node: HTMLElement) {
  firePointer(node, 'pointermove', {
    pointerId: 2,
    clientX: 200,
    clientY: 0,
  });
  expect(scaleAttr()).toBe('2');
}

function pinchZoomAndRestore(node: HTMLElement) {
  spreadPinch(node);
  pinchEnd(node);
  expect(node.style.touchAction).not.toBe('none');
}

function scrollNodeFromDom() {
  const surface = document.querySelector(`[${SCALE_ATTR}]`);
  return surface?.parentElement as HTMLElement;
}

function renderPlainViewer() {
  render(
    <ViewerChrome>
      <p>Body</p>
    </ViewerChrome>,
  );
  return scrollNodeFromDom();
}

function pressZoomIn(node: HTMLElement) {
  node.focus();
  fireEvent.keyDown(node, { key: '+' });
}

function wheelAtCursor(node: HTMLElement) {
  fireEvent.wheel(node, {
    ctrlKey: true,
    deltaY: -120,
    clientX: 50,
    clientY: 100,
  });
}

// With jsdom's zero rect, the anchor math reduces to
// (scroll + client) * ratio - client; both wheels here use ratio exp(0.24).
function expectAnchoredScroll(node: HTMLElement) {
  const ratio = Math.exp(0.24);
  expect(node.scrollLeft).toBeCloseTo(150 * ratio - 50, 5);
  expect(node.scrollTop).toBeCloseTo(300 * ratio - 100, 5);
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

    pinchStart(node);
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

    pinchStart(node);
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

    pinchStart(node);
    expect(node.style.touchAction).toBe('none');
    pinchZoomAndRestore(node);
  });

  it('ignores stray pointer moves outside a pinch', () => {
    const node = renderViewer();

    firePointer(node, 'pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
    firePointer(node, 'pointermove', { pointerId: 1, clientX: 50, clientY: 0 });
    firePointer(node, 'pointermove', { pointerId: 99, clientX: 0, clientY: 0 });

    expect(scaleAttr()).toBe('1');
  });

  it('does not attach gesture listeners when zoom labels are absent', () => {
    const node = renderPlainViewer();

    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });
    fireEvent.keyDown(node, { key: '+' });

    expect(scaleAttr()).toBe('1');
  });
});

describe('pdf zoom gesture arithmetic', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('applies the exponential wheel rate to pixel deltas', () => {
    const node = renderViewer();

    // deltaY -120 -> scale * exp(0.24); a line-mode or sign-flipped
    // mutant lands on a clamp or a visibly different factor.
    expect(fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 })).toBe(false);
    expect(Number(scaleAttr())).toBeCloseTo(Math.exp(0.24), 5);
  });

  it('converts line-mode wheel deltas to pixels', () => {
    const node = renderViewer();

    fireEvent.wheel(node, { ctrlKey: true, deltaY: -6, deltaMode: 1 });

    expect(Number(scaleAttr())).toBeCloseTo(Math.exp(0.192), 5);
  });

  it('anchors scroll compensation to the cursor exactly', () => {
    const node = renderViewer();
    node.scrollLeft = 100;
    node.scrollTop = 200;

    wheelAtCursor(node);

    expectAnchoredScroll(node);
  });

  it('rescales scroll by the zoom ratio, not the absolute scale', () => {
    const node = renderViewer();
    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });
    expect(Number(scaleAttr())).toBeCloseTo(Math.exp(0.24), 5);
    node.scrollLeft = 100;
    node.scrollTop = 200;

    // Second wheel multiplies scale by exp(0.24) again, so the scroll
    // ratio is exp(0.24) - not scale * scale.
    wheelAtCursor(node);

    expectAnchoredScroll(node);
  });
});

describe('pdf zoom gesture edge cases', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('measures pinch distance between off-origin pointers', () => {
    const node = renderViewer();

    pinchBetween(node, { x: 50, y: 50 }, { x: 150, y: 150 });
    firePointer(node, 'pointermove', {
      pointerId: 2,
      clientX: 250,
      clientY: 250,
    });

    expect(scaleAttr()).toBe('2');
  });

  it('ignores moves from pointers that never touched down mid-pinch', () => {
    const node = renderViewer();
    pinchStart(node);

    firePointer(node, 'pointermove', {
      pointerId: 99,
      clientX: 300,
      clientY: 0,
    });

    expect(scaleAttr()).toBe('1');
  });

  it('keeps pinch state when a third pointer lifts', () => {
    const node = renderViewer();
    pinchStart(node);
    expect(node.style.touchAction).toBe('none');

    firePointer(node, 'pointerdown', {
      pointerId: 3,
      clientX: 50,
      clientY: 50,
    });
    firePointer(node, 'pointerup', { pointerId: 3 });
    expect(node.style.touchAction).toBe('none');

    pinchZoomAndRestore(node);
  });

  it('captures each pointer for the gesture', () => {
    const node = renderViewer();
    const capture = jest.fn();
    Object.defineProperty(node, 'setPointerCapture', { value: capture });

    pinchStart(node);

    expect(capture).toHaveBeenCalledWith(1);
    expect(capture).toHaveBeenCalledWith(2);
  });
});

describe('pdf zoom keyboard lifecycle', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('resets to fit with ctrl+0 straight from a manual zoom', () => {
    const node = renderViewer();
    node.focus();

    expect(fireEvent.keyDown(node, { key: '+' })).toBe(false);
    expect(scaleAttr()).toBe('1.25');
    fireEvent.keyDown(node, { key: '0', ctrlKey: true });
    expect(scaleAttr()).toBe('1');
  });

  it('ignores other modified keys', () => {
    const node = renderViewer();
    pressZoomIn(node);

    fireEvent.keyDown(node, { key: '1', ctrlKey: true });

    expect(scaleAttr()).toBe('1.25');
  });

  it('steps down with - instead of resetting to fit', () => {
    const node = renderViewer();
    pressZoomIn(node);
    pressZoomIn(node);
    expect(scaleAttr()).toBe('1.5625');

    fireEvent.keyDown(node, { key: '-' });

    expect(scaleAttr()).toBe('1.25');
  });

  it('ignores keys when zoom is disabled even with focus inside', () => {
    render(
      <ViewerChrome>
        <button type="button">inside</button>
      </ViewerChrome>,
    );
    const button = screen.getByRole('button');
    button.focus();

    fireEvent.keyDown(button, { key: '+' });

    expect(scaleAttr()).toBe('1');
  });

  it('detaches the keyboard listener when zoom is disabled', () => {
    const { rerender } = render(
      <ViewerChrome zoomLabels={ZOOM_LABELS}>
        <button type="button">inside</button>
      </ViewerChrome>,
    );
    const button = screen.getByText('inside');
    button.focus();
    fireEvent.keyDown(button, { key: '+' });
    expect(scaleAttr()).toBe('1.25');

    rerender(
      <ViewerChrome>
        <button type="button">inside</button>
      </ViewerChrome>,
    );
    fireEvent.keyDown(button, { key: '+' });

    expect(scaleAttr()).toBe('1.25');
  });

  it('attaches wheel gestures when zoom labels appear', () => {
    const { rerender } = render(
      <ViewerChrome>
        <p>Body</p>
      </ViewerChrome>,
    );
    const node = scrollNodeFromDom();

    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });
    expect(scaleAttr()).toBe('1');

    rerender(
      <ViewerChrome zoomLabels={ZOOM_LABELS}>
        <p>Body</p>
      </ViewerChrome>,
    );
    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });

    expect(Number(scaleAttr())).toBeGreaterThan(1);
  });
});
