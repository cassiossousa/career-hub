import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { MarginRuler, VerticalMarginRuler } from './MarginRuler';
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  type PageMarginSide,
  type PageMargins,
} from './pageMargins';
import type { ResumePdfMarginLabels } from './types';

const TOP_MARGIN_LABEL = 'Top margin';
const BOTTOM_MARGIN_LABEL = 'Bottom margin';
const AGENT_ID_ATTR = 'data-agent-id';

const LABELS: ResumePdfMarginLabels = {
  group: 'Page margins',
  leftMargin: 'Left margin',
  rightMargin: 'Right margin',
  topMargin: TOP_MARGIN_LABEL,
  bottomMargin: BOTTOM_MARGIN_LABEL,
  reset: 'Reset margins',
  menu: 'More options',
  verticalGroup: 'Vertical page margins',
};

const WIDTH_MM = A4_WIDTH_MM;

type MarginChange = (side: PageMarginSide, valueMm: number) => void;
type MarginChangeMock = jest.MockedFunction<MarginChange>;

function marginChangeMock(): MarginChangeMock {
  return jest.fn<ReturnType<MarginChange>, Parameters<MarginChange>>();
}

function renderRuler(
  margins: PageMargins = { leftMm: 14, rightMm: 20, topMm: 10, bottomMm: 30 },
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

function beginRulerPointer(clientX = 100) {
  const onMarginChange = renderRuler();
  mockRulerRect(ruler());
  firePointer(ruler(), 'pointerdown', { clientX, pointerId: 1 });
  return onMarginChange;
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
    renderRuler(
      { leftMm: 21, rightMm: 42, topMm: 10, bottomMm: 30 },
      marginChangeMock(),
      1,
    );

    // 21mm of 210mm = 10%; right marker sits 42mm from the right edge.
    expect(marker('left').getAttribute('data-margin-mm')).toBe('21');
    expect(marker('right').getAttribute('data-margin-mm')).toBe('42');
  });

  it('renders nothing until the page width is known', () => {
    const { container } = render(
      <MarginRuler
        labels={LABELS}
        margins={{ leftMm: 14, rightMm: 14, topMm: 14, bottomMm: 14 }}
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
    expect(getComputedStyle(majorTick).width).toBe('1px');
    expect(getComputedStyle(majorTick).left).toContain('%');
  });

  it('exposes a stable agent id and horizontal surface styling', () => {
    renderRuler();

    expect(ruler()).toHaveAttribute(AGENT_ID_ATTR, 'margin-ruler');
    const style = getComputedStyle(ruler());
    expect(style.height).toBe('28px');
    expect(style.borderBottomWidth).toBe('1px');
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
    const onMarginChange = beginRulerPointer();

    firePointer(ruler(), 'pointermove', { clientX: 130, pointerId: 1 });
    firePointer(ruler(), 'pointerup', { clientX: 130, pointerId: 1 });

    expect(onMarginChange).not.toHaveBeenCalled();
  });

  it('treats vertical pointer movement on the horizontal ruler as a tap', () => {
    const onMarginChange = renderRuler();
    mockRulerRect(ruler());

    firePointer(ruler(), 'pointerdown', {
      clientX: 100,
      clientY: 0,
      pointerId: 1,
    });
    firePointer(ruler(), 'pointermove', {
      clientX: 100,
      clientY: 50,
      pointerId: 1,
    });
    firePointer(ruler(), 'pointerup', {
      clientX: 100,
      clientY: 50,
      pointerId: 1,
    });

    // 100px of 420px = 50mm, left of center - the Y movement is ignored.
    expect(onMarginChange).toHaveBeenCalledWith('left', 50);
  });

  it('treats ruler movement within the slop as a tap', () => {
    const onMarginChange = beginRulerPointer();

    firePointer(ruler(), 'pointermove', { clientX: 103, pointerId: 1 });
    firePointer(ruler(), 'pointerup', { clientX: 103, pointerId: 1 });

    // 103px of 420px = 51.5mm, left of center.
    expect(onMarginChange).toHaveBeenCalledWith('left', 51.5);
  });

  it('treats movement of exactly the slop distance as a tap', () => {
    const onMarginChange = beginRulerPointer();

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
    const onMarginChange = beginRulerPointer();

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
    const onMarginChange = renderRuler({
      leftMm: 14,
      rightMm: 20,
      topMm: 10,
      bottomMm: 30,
    });

    dragAcross(marker('left'), 200, 300);

    // 100px at 96dpi = 26.458mm; snapped to 0.5 -> 26.5; 14 + 26.5 = 40.5
    const lastCall = lastMarginCall(onMarginChange);
    expect(lastCall?.[0]).toBe('left');
    expect(lastCall?.[1]).toBeCloseTo(40.5, 1);
  });

  it('drags the right marker in the pointer direction', () => {
    const onMarginChange = renderRuler();

    dragAcross(marker('right'), 300, 200);

    // Moving left grows the right margin measured from the right edge:
    // 20 + 26.458 = 46.458.
    const lastCall = lastMarginCall(onMarginChange);
    expect(lastCall?.[0]).toBe('right');
    expect(lastCall?.[1]).toBeCloseTo(46.5, 1);
  });

  it('scales drag deltas by the zoom factor', () => {
    const onMarginChange = renderRuler(
      { leftMm: 14, rightMm: 20, topMm: 10, bottomMm: 30 },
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
    const onMarginChange = renderRuler({
      leftMm: 14,
      rightMm: 20,
      topMm: 10,
      bottomMm: 30,
    });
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

    expect(marker('left')).toHaveAttribute(AGENT_ID_ATTR, 'margin-left');
    expect(marker('right')).toHaveAttribute(AGENT_ID_ATTR, 'margin-right');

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
    renderRuler({ leftMm: 14, rightMm: 20, topMm: 10, bottomMm: 30 });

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

const VERTICAL_MARGINS: PageMargins = {
  leftMm: 14,
  rightMm: 20,
  topMm: 10,
  bottomMm: 30,
};

function renderVerticalRuler(
  margins: PageMargins = VERTICAL_MARGINS,
  onMarginChange: MarginChangeMock = marginChangeMock(),
  pageHeightMm = A4_HEIGHT_MM,
) {
  render(
    <VerticalMarginRuler
      labels={LABELS}
      margins={margins}
      pageHeightMm={pageHeightMm}
      scale={1}
      onMarginChange={onMarginChange}
    />,
  );
  return onMarginChange;
}

function verticalRuler() {
  return screen.getByRole('group', { name: LABELS.verticalGroup });
}

function verticalMarker(
  name: typeof TOP_MARGIN_LABEL | typeof BOTTOM_MARGIN_LABEL,
) {
  return screen.getByRole('slider', { name });
}

function mockVerticalRulerRect(element: Element, height = 594) {
  jest.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 28,
    bottom: height,
    width: 28,
    height,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
}

function tapVerticalRulerAt(element: Element, y: number) {
  firePointer(element, 'pointerdown', { clientY: y, pointerId: 1 });
  firePointer(element, 'pointerup', { clientY: y, pointerId: 1 });
}

function dragVerticalAcross(node: Element, fromY: number, toY: number) {
  firePointer(node, 'pointerdown', { clientY: fromY, pointerId: 1 });
  firePointer(node, 'pointermove', { clientY: toY, pointerId: 1 });
  firePointer(node, 'pointerup', { pointerId: 1 });
}

describe('VerticalMarginRuler', () => {
  it('renders a labelled group with top/bottom slider markers', () => {
    renderVerticalRuler();

    expect(verticalRuler()).toBeInTheDocument();
    const top = verticalMarker(TOP_MARGIN_LABEL);
    const bottom = verticalMarker(BOTTOM_MARGIN_LABEL);
    expect(top).toHaveAttribute('aria-orientation', 'vertical');
    expect(top).toHaveAttribute('aria-valuenow', '10');
    expect(top).toHaveAttribute('aria-valuetext', '10 mm');
    expect(bottom).toHaveAttribute('aria-valuenow', '30');
    expect(top).toHaveAttribute('tabindex', '0');
    expect(top).toHaveAttribute(AGENT_ID_ATTR, 'margin-top');
    expect(bottom).toHaveAttribute(AGENT_ID_ATTR, 'margin-bottom');
  });

  it('renders nothing until the page height is known', () => {
    const { container } = render(
      <VerticalMarginRuler
        labels={LABELS}
        margins={VERTICAL_MARGINS}
        pageHeightMm={0}
        scale={1}
        onMarginChange={marginChangeMock()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('positions markers at their margin offsets along the height', () => {
    renderVerticalRuler({ ...VERTICAL_MARGINS, topMm: 29.7, bottomMm: 59.4 });

    // 29.7mm of 297mm = 10% from the top; bottom sits 59.4mm above the
    // bottom edge -> 237.6mm from the top = 80%.
    const topStyle = getComputedStyle(verticalMarker(TOP_MARGIN_LABEL));
    const bottomStyle = getComputedStyle(verticalMarker(BOTTOM_MARGIN_LABEL));
    expect(topStyle.top).toContain('10%');
    expect(bottomStyle.top).toContain('80%');
  });

  it('sets the top margin when tapping above center', () => {
    const onMarginChange = renderVerticalRuler();
    mockVerticalRulerRect(verticalRuler());

    // 148.5px of 594px = 25% of 297mm = 74.25mm -> top margin
    tapVerticalRulerAt(verticalRuler(), 148.5);

    expect(onMarginChange).toHaveBeenCalledWith('top', 74.25);
  });

  it('sets the bottom margin when tapping below center', () => {
    const onMarginChange = renderVerticalRuler();
    mockVerticalRulerRect(verticalRuler());

    // Tap at 75% down -> bottom margin = 25% of 297mm = 74.25mm
    tapVerticalRulerAt(verticalRuler(), 445.5);

    expect(onMarginChange).toHaveBeenCalledWith('bottom', 74.25);
  });

  it('drags the top marker vertically and reports the new margin', () => {
    const onMarginChange = renderVerticalRuler();

    dragVerticalAcross(verticalMarker(TOP_MARGIN_LABEL), 200, 300);

    // 100px at 96dpi = 26.458mm; snapped to 0.5 -> 26.5; 10 + 26.5 = 36.5
    const lastCall = lastMarginCall(onMarginChange);
    expect(lastCall?.[0]).toBe('top');
    expect(lastCall?.[1]).toBeCloseTo(36.5, 1);
  });

  it('drags the bottom marker in the pointer direction', () => {
    const onMarginChange = renderVerticalRuler();

    dragVerticalAcross(verticalMarker(BOTTOM_MARGIN_LABEL), 400, 300);

    // Moving up grows the bottom margin measured from the bottom edge:
    // 30 + 26.458 = 56.458.
    const lastCall = lastMarginCall(onMarginChange);
    expect(lastCall?.[0]).toBe('bottom');
    expect(lastCall?.[1]).toBeCloseTo(56.5, 1);
  });

  it('adjusts vertical margins with up/down arrow keys', () => {
    const onMarginChange = renderVerticalRuler();
    const top = verticalMarker(TOP_MARGIN_LABEL);
    const bottom = verticalMarker(BOTTOM_MARGIN_LABEL);

    fireEvent.keyDown(top, { key: 'ArrowDown' });
    expect(onMarginChange).toHaveBeenLastCalledWith('top', 11);

    fireEvent.keyDown(top, { key: 'ArrowDown', shiftKey: true });
    // Controlled: each keydown recomputes from props (topMm stays 10),
    // so shift adds a 10mm step to the original value, not the last call.
    expect(onMarginChange).toHaveBeenLastCalledWith('top', 20);

    fireEvent.keyDown(bottom, { key: 'ArrowUp' });
    expect(onMarginChange).toHaveBeenLastCalledWith('bottom', 31);

    // Horizontal arrows do not move vertical markers.
    expect(fireEvent.keyDown(top, { key: 'ArrowRight' })).toBe(true);
    expect(onMarginChange).toHaveBeenCalledTimes(3);
  });

  it('uses a vertical resize cursor on the markers', () => {
    renderVerticalRuler();

    expect(getComputedStyle(verticalMarker(TOP_MARGIN_LABEL)).cursor).toBe(
      'ns-resize',
    );
  });
});

describe('VerticalMarginRuler surface', () => {
  it('exposes a stable agent id and vertical surface styling', () => {
    renderVerticalRuler();

    expect(verticalRuler()).toHaveAttribute(
      AGENT_ID_ATTR,
      'margin-ruler-vertical',
    );
    const style = getComputedStyle(verticalRuler());
    expect(style.width).toBe('28px');
    expect(style.height).toBe(`${A4_HEIGHT_MM}mm`);
    expect(style.borderRightWidth).toBe('1px');
  });

  it('lays out tick marks along the vertical axis', () => {
    renderVerticalRuler();

    const majorTick = verticalRuler().children[0] as HTMLElement;
    const minorTick = verticalRuler().children[1] as HTMLElement;
    const majorStyle = getComputedStyle(majorTick);
    expect(majorStyle.position).toBe('absolute');
    expect(majorStyle.top).toContain('%');
    expect(majorStyle.height).toBe('1px');
    expect(majorStyle.width).toBe('10px');
    expect(getComputedStyle(minorTick).width).toBe('5px');
    expect(getComputedStyle(minorTick).height).toBe('1px');
  });

  it('rotates vertical tick labels along the ruler', () => {
    renderVerticalRuler();

    const style = getComputedStyle(screen.getByText('150'));
    expect(style.transform).toContain('rotate(-90deg)');
    expect(style.top).toContain('%');
  });

  it('treats horizontal pointer movement on the vertical ruler as a tap', () => {
    const onMarginChange = renderVerticalRuler();
    mockVerticalRulerRect(verticalRuler());

    firePointer(verticalRuler(), 'pointerdown', {
      clientY: 100,
      clientX: 0,
      pointerId: 1,
    });
    firePointer(verticalRuler(), 'pointermove', {
      clientY: 100,
      clientX: 50,
      pointerId: 1,
    });
    firePointer(verticalRuler(), 'pointerup', {
      clientY: 100,
      clientX: 50,
      pointerId: 1,
    });

    // 100px of 594px = 50mm of 297mm, above center - X movement ignored.
    expect(onMarginChange).toHaveBeenCalledWith('top', 50);
  });
});
