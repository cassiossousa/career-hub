import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { MarginRuler } from './MarginRuler';
import {
  A4_WIDTH_MM,
  type PageMarginSide,
  type PageMargins,
} from './pageMargins';
import type { ResumePdfMarginLabels } from './types';

const LABELS: ResumePdfMarginLabels = {
  group: 'Page margins',
  leftMargin: 'Left margin',
  rightMargin: 'Right margin',
  reset: 'Reset margins',
};

const WIDTH_MM = A4_WIDTH_MM;

type MarginChange = (side: PageMarginSide, valueMm: number) => void;
type MarginChangeMock = jest.MockedFunction<MarginChange>;

function marginChangeMock(): MarginChangeMock {
  return jest.fn<ReturnType<MarginChange>, Parameters<MarginChange>>();
}

function renderRuler(
  margins: PageMargins = { leftMm: 14, rightMm: 20 },
  onMarginChange: MarginChangeMock = marginChangeMock(),
  scale = 1,
) {
  render(
    <MarginRuler
      labels={LABELS}
      margins={margins}
      pageWidthMm={WIDTH_MM}
      scale={scale}
      onMarginChange={onMarginChange}
    />,
  );
  return onMarginChange;
}

function marker(side: PageMarginSide) {
  return screen.getByRole('slider', {
    name: LABELS[side === 'left' ? 'leftMargin' : 'rightMargin'],
  });
}

function ruler() {
  return screen.getByRole('group', { name: LABELS.group });
}

// jsdom has no PointerEvent; dispatch a generic Event carrying the
// pointer props the handlers read (same pattern as PdfZoomGestures.spec).
function firePointer(
  node: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  props: Record<string, number> = {},
) {
  const event = new Event(type, { bubbles: true });
  Object.assign(event, props);
  act(() => {
    node.dispatchEvent(event);
  });
}

function dragAcross(node: Element, fromX: number, toX: number) {
  firePointer(node, 'pointerdown', { clientX: fromX, pointerId: 1 });
  firePointer(node, 'pointermove', { clientX: toX, pointerId: 1 });
  firePointer(node, 'pointerup', { pointerId: 1 });
}

function lastMarginCall(onMarginChange: MarginChangeMock) {
  return onMarginChange.mock.calls.at(-1);
}

function mockRulerRect(element: Element, width = 420) {
  jest.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: width,
    bottom: 28,
    width,
    height: 28,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
}

function tapRulerAt(element: Element, x: number) {
  firePointer(element, 'pointerdown', { clientX: x, pointerId: 1 });
  firePointer(element, 'pointerup', { clientX: x, pointerId: 1 });
}

describe('MarginRuler', () => {
  it('renders a labelled group with two slider markers', () => {
    renderRuler();

    expect(ruler()).toBeInTheDocument();
    const left = marker('left');
    const right = marker('right');
    expect(left).toHaveAttribute('aria-orientation', 'horizontal');
    expect(left).toHaveAttribute('aria-valuenow', '14');
    expect(left).toHaveAttribute('aria-valuetext', '14 mm');
    expect(right).toHaveAttribute('aria-valuenow', '20');
    expect(left).toHaveAttribute('tabindex', '0');
  });

  it('positions markers at their margin offsets', () => {
    renderRuler({ leftMm: 21, rightMm: 42 }, marginChangeMock(), 1);

    // 21mm of 210mm = 10%; right marker sits 42mm from the right edge.
    expect(marker('left').getAttribute('data-margin-mm')).toBe('21');
    expect(marker('right').getAttribute('data-margin-mm')).toBe('42');
  });

  it('renders nothing until the page width is known', () => {
    const { container } = render(
      <MarginRuler
        labels={LABELS}
        margins={{ leftMm: 14, rightMm: 14 }}
        pageWidthMm={0}
        scale={1}
        onMarginChange={marginChangeMock()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('renders major tick labels only, absolutely positioned', () => {
    renderRuler();

    for (const label of ['0', '50', '100', '150', '200']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.queryByText('10')).not.toBeInTheDocument();
    expect(screen.queryByText('20')).not.toBeInTheDocument();

    const labelStyle = getComputedStyle(screen.getByText('50'));
    expect(labelStyle.position).toBe('absolute');
    expect(labelStyle.fontSize).toBe('9px');
  });

  it('renders one tick mark per step with major ticks taller', () => {
    renderRuler();

    // 22 tick marks (0..210 step 10) + 5 labels + 2 markers.
    expect(ruler().childElementCount).toBe(29);

    const majorTick = ruler().children[0] as HTMLElement;
    const minorTick = ruler().children[1] as HTMLElement;
    expect(majorTick).toHaveAttribute('aria-hidden', 'true');
    expect(getComputedStyle(majorTick).position).toBe('absolute');
    expect(getComputedStyle(majorTick).height).toBe('10px');
    expect(getComputedStyle(minorTick).height).toBe('5px');
  });
});

describe('MarginRuler ruler taps', () => {
  it('sets the left margin when tapping the left half of the ruler', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    // 105px of 420px = 25% of 210mm = 52.5mm -> left margin
    tapRulerAt(ruler(), 105);

    expect(onMarginChange).toHaveBeenCalledWith('left', 52.5);
  });

  it('sets the right margin when tapping the right half of the ruler', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    // Tap at 75% -> right margin = 25% of 210mm = 52.5mm
    tapRulerAt(ruler(), 315);

    expect(onMarginChange).toHaveBeenCalledWith('right', 52.5);
  });

  it('ignores ruler taps that moved beyond the slop', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    firePointer(ruler(), 'pointerdown', { clientX: 100, pointerId: 1 });
    firePointer(ruler(), 'pointermove', { clientX: 130, pointerId: 1 });
    firePointer(ruler(), 'pointerup', { clientX: 130, pointerId: 1 });

    expect(onMarginChange).not.toHaveBeenCalled();
  });

  it('treats ruler movement within the slop as a tap', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    firePointer(ruler(), 'pointerdown', { clientX: 100, pointerId: 1 });
    firePointer(ruler(), 'pointermove', { clientX: 103, pointerId: 1 });
    firePointer(ruler(), 'pointerup', { clientX: 103, pointerId: 1 });

    // 103px of 420px = 51.5mm, left of center.
    expect(onMarginChange).toHaveBeenCalledWith('left', 51.5);
  });

  it('treats movement of exactly the slop distance as a tap', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    firePointer(ruler(), 'pointerdown', { clientX: 100, pointerId: 1 });
    firePointer(ruler(), 'pointermove', { clientX: 104, pointerId: 1 });
    firePointer(ruler(), 'pointerup', { clientX: 104, pointerId: 1 });

    expect(onMarginChange).toHaveBeenCalledWith('left', 52);
  });

  it('ignores a ruler pointerup without a preceding pointerdown', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    firePointer(ruler(), 'pointerup', { clientX: 105, pointerId: 1 });

    expect(onMarginChange).not.toHaveBeenCalled();
  });

  it('cancels a pending ruler tap on pointercancel', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    firePointer(ruler(), 'pointerdown', { clientX: 100, pointerId: 1 });
    firePointer(ruler(), 'pointercancel', { pointerId: 1 });
    firePointer(ruler(), 'pointerup', { clientX: 100, pointerId: 1 });

    expect(onMarginChange).not.toHaveBeenCalled();
  });

  it('ignores ruler taps when the ruler has no measurable width', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler(), 0);

    tapRulerAt(ruler(), 105);

    expect(onMarginChange).not.toHaveBeenCalled();
  });

  it('keeps marker presses from starting a ruler tap', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    firePointer(marker('left'), 'pointerdown', {
      clientX: 200,
      pointerId: 1,
    });
    firePointer(ruler(), 'pointerup', { clientX: 200, pointerId: 1 });

    expect(onMarginChange).not.toHaveBeenCalled();
  });
});

describe('MarginRuler marker drag', () => {
  it('drags the left marker and reports the new margin', () => {
    const onMarginChange = renderRuler({ leftMm: 14, rightMm: 20 });

    dragAcross(marker('left'), 200, 300);

    // 100px at 96dpi = 26.458mm; snapped to 0.5 -> 26.5; 14 + 26.5 = 40.5
    const lastCall = lastMarginCall(onMarginChange);
    expect(lastCall?.[0]).toBe('left');
    expect(lastCall?.[1]).toBeCloseTo(40.5, 1);
  });

  it('scales drag deltas by the zoom factor', () => {
    const onMarginChange = renderRuler(
      { leftMm: 14, rightMm: 20 },
      marginChangeMock(),
      2,
    );

    dragAcross(marker('left'), 200, 300);

    // At 2x zoom, 100 screen px is 50 layout px = 13.23mm; 14 + 13.23 = 27.23
    // (rounding to 0.5mm happens in setMargin's clamp, not in the ruler).
    expect(lastMarginCall(onMarginChange)?.[1]).toBeCloseTo(27.23, 2);
  });

  it('does not report a change for a tap on the marker', () => {
    const onMarginChange = renderRuler();

    tapRulerAt(marker('left'), 200);

    expect(onMarginChange).not.toHaveBeenCalled();
  });

  it('ignores non-primary pointer buttons but drags on the primary one', () => {
    const onMarginChange = renderRuler();
    const left = marker('left');

    firePointer(left, 'pointerdown', {
      clientX: 200,
      pointerId: 1,
      button: 2,
    });
    firePointer(left, 'pointermove', { clientX: 300, pointerId: 1 });
    firePointer(left, 'pointerup', { pointerId: 1 });
    expect(onMarginChange).not.toHaveBeenCalled();

    firePointer(left, 'pointerdown', {
      clientX: 200,
      pointerId: 1,
      button: 0,
    });
    firePointer(left, 'pointermove', { clientX: 300, pointerId: 1 });
    firePointer(left, 'pointerup', { pointerId: 1 });
    expect(onMarginChange).toHaveBeenCalled();
  });

  it('does not report marker movement within the slop', () => {
    const onMarginChange = renderRuler();
    const left = marker('left');

    firePointer(left, 'pointerdown', { clientX: 200, pointerId: 1 });
    firePointer(left, 'pointermove', { clientX: 202, pointerId: 1 });
    firePointer(left, 'pointermove', { clientX: 204, pointerId: 1 });
    firePointer(left, 'pointerup', { pointerId: 1 });

    expect(onMarginChange).not.toHaveBeenCalled();
  });

  it('ignores marker pointer moves without a preceding pointerdown', () => {
    const onMarginChange = renderRuler();

    firePointer(marker('left'), 'pointermove', {
      clientX: 300,
      pointerId: 1,
    });

    expect(onMarginChange).not.toHaveBeenCalled();
  });

  it('stops dragging after pointerup and pointercancel', () => {
    const onMarginChange = renderRuler();
    const left = marker('left');

    dragAcross(left, 200, 300);
    firePointer(left, 'pointermove', { clientX: 350, pointerId: 1 });
    expect(onMarginChange).toHaveBeenCalledTimes(1);

    firePointer(left, 'pointerdown', { clientX: 200, pointerId: 1 });
    firePointer(left, 'pointermove', { clientX: 300, pointerId: 1 });
    firePointer(left, 'pointercancel', { pointerId: 1 });
    firePointer(left, 'pointermove', { clientX: 350, pointerId: 1 });
    expect(onMarginChange).toHaveBeenCalledTimes(2);
  });
});

describe('MarginRuler marker keyboard and accessibility', () => {
  it('adjusts margins with arrow keys, honoring shift for larger steps', () => {
    const onMarginChange = renderRuler({ leftMm: 14, rightMm: 20 });
    const left = marker('left');
    const right = marker('right');

    fireEvent.keyDown(left, { key: 'ArrowRight' });
    expect(onMarginChange).toHaveBeenLastCalledWith('left', 15);

    fireEvent.keyDown(left, { key: 'ArrowRight', shiftKey: true });
    expect(onMarginChange).toHaveBeenLastCalledWith('left', 24);

    fireEvent.keyDown(left, { key: 'ArrowLeft' });
    expect(onMarginChange).toHaveBeenLastCalledWith('left', 13);

    // Right marker mirrors: ArrowRight shrinks the right margin.
    fireEvent.keyDown(right, { key: 'ArrowRight' });
    expect(onMarginChange).toHaveBeenLastCalledWith('right', 19);

    fireEvent.keyDown(right, { key: 'Home' });
    expect(onMarginChange).toHaveBeenLastCalledWith('right', 0);

    fireEvent.keyDown(left, { key: 'End' });
    const endCall = onMarginChange.mock.calls.at(-1);
    expect(endCall?.[0]).toBe('left');
    // max = 210 - 60 - 20 = 130
    expect(endCall?.[1]).toBe(130);
  });

  it('ignores unmapped keys and prevents default on mapped ones', () => {
    const onMarginChange = renderRuler();
    const left = marker('left');

    expect(fireEvent.keyDown(left, { key: 'a' })).toBe(true);
    expect(onMarginChange).not.toHaveBeenCalled();

    expect(fireEvent.keyDown(left, { key: 'ArrowRight' })).toBe(false);
    expect(onMarginChange).toHaveBeenLastCalledWith('left', 15);
  });

  it('exposes stable agent ids and styles markers as drag handles', () => {
    renderRuler();

    expect(marker('left')).toHaveAttribute('data-agent-id', 'margin-left');
    expect(marker('right')).toHaveAttribute('data-agent-id', 'margin-right');

    const style = getComputedStyle(marker('left'));
    expect(style.cursor).toBe('ew-resize');
    expect(style.position).toBe('absolute');

    for (const side of ['left', 'right'] as const) {
      expect(
        marker(side).querySelector('span[aria-hidden="true"]'),
      ).not.toBeNull();
    }
  });

  it('positions the right marker from the right edge of the page', () => {
    renderRuler({ leftMm: 14, rightMm: 20 });

    // (210 - 20) / 210 = 90.476% from the left.
    expect(getComputedStyle(marker('right')).left).toContain('90.476');
  });

  it('captures the pointer on the marker when supported', () => {
    renderRuler();
    const left = marker('left');
    const capture = jest.fn();
    Object.defineProperty(left, 'setPointerCapture', {
      configurable: true,
      value: capture,
    });

    firePointer(left, 'pointerdown', { clientX: 200, pointerId: 7 });

    expect(capture).toHaveBeenCalledWith(7);
  });
});
