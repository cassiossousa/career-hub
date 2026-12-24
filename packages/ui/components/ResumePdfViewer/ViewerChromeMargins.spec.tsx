import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { RESUME_MARGIN_SPEC_LABELS } from '../../testkit/ResumePdfViewerFixture';
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  defaultMarginsForMode,
  type PageMarginSide,
  type PageMargins,
} from './pageMargins';
import { marginOverlay } from './ViewerChromeMargins';

type SetMargin = (
  side: PageMarginSide,
  valueMm: number,
  extentMm: number,
) => void;

const NON_DEFAULT_MARGINS: PageMargins = {
  leftMm: 30,
  rightMm: 10,
  topMm: 25,
  bottomMm: 15,
};

function setMarginMock() {
  return jest.fn<ReturnType<SetMargin>, Parameters<SetMargin>>();
}

function overlayFor(
  overrides: Partial<Parameters<typeof marginOverlay>[0]> = {},
) {
  return marginOverlay({
    marginLabels: RESUME_MARGIN_SPEC_LABELS,
    margins: NON_DEFAULT_MARGINS,
    widthMm: A4_WIDTH_MM,
    heightMm: A4_HEIGHT_MM,
    scale: 1,
    mode: 'multi-page',
    setMargin: setMarginMock(),
    resetMargins: jest.fn(),
    ...overrides,
  });
}

// jsdom has no PointerEvent; dispatch a generic Event carrying the
// pointer props the handlers read (same pattern as MarginRuler.spec).
function firePointer(
  node: Element,
  type: 'pointerdown' | 'pointerup',
  props: Record<string, number> = {},
) {
  const event = new Event(type, { bubbles: true });
  Object.assign(event, props);
  act(() => {
    node.dispatchEvent(event);
  });
}

function tapAt(node: Element, axis: 'clientX' | 'clientY', value: number) {
  firePointer(node, 'pointerdown', { [axis]: value, pointerId: 1 });
  firePointer(node, 'pointerup', { [axis]: value, pointerId: 1 });
}

function mockRulerRect(element: Element, width: number, height: number) {
  jest.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: width,
    bottom: height,
    width,
    height,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
}

describe('marginOverlay', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns an empty overlay without margin labels', () => {
    const overlay = overlayFor({ marginLabels: undefined });

    expect(overlay.effective).toBeUndefined();
    expect(overlay.ruler).toBeNull();
    expect(overlay.sideRuler).toBeNull();
    expect(overlay.marginControls).toBeNull();
  });

  it('returns clamped margins and renderable nodes when labels are set', () => {
    const overlay = overlayFor();

    expect(overlay.effective).toEqual(NON_DEFAULT_MARGINS);

    render(
      <div>
        {overlay.ruler}
        {overlay.sideRuler}
        {overlay.marginControls}
      </div>,
    );
    expect(
      screen.getByRole('group', { name: 'Page margins' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Vertical page margins' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'More options' }),
    ).toBeInTheDocument();
  });

  it('omits the side ruler outside paged mode', () => {
    const overlay = overlayFor({ mode: 'one-page', heightMm: 0 });

    expect(overlay.sideRuler).toBeNull();
    expect(overlay.ruler).not.toBeNull();
    expect(overlay.marginControls).not.toBeNull();
  });

  it('omits the side ruler when the page height is unknown', () => {
    const overlay = overlayFor({ heightMm: 0 });

    expect(overlay.sideRuler).toBeNull();
  });

  it('keeps the reset item enabled while margins match the mode defaults', () => {
    const overlay = overlayFor({
      margins: defaultMarginsForMode('multi-page'),
    });
    render(<div>{overlay.marginControls}</div>);

    fireEvent.click(screen.getByRole('button', { name: 'More options' }));

    expect(
      screen.getByRole('menuitem', { name: 'Reset margins' }),
    ).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('enables the reset item once any margin differs from the defaults', () => {
    const nearDefault = {
      ...defaultMarginsForMode('multi-page'),
      leftMm: 20,
    };
    const overlay = overlayFor({ margins: nearDefault });
    render(<div>{overlay.marginControls}</div>);

    fireEvent.click(screen.getByRole('button', { name: 'More options' }));

    expect(
      screen.getByRole('menuitem', { name: 'Reset margins' }),
    ).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('wires the reset item to resetMargins', () => {
    const resetMargins = jest.fn();
    const overlay = overlayFor({
      margins: { ...defaultMarginsForMode('multi-page'), leftMm: 20 },
      resetMargins,
    });
    render(<div>{overlay.marginControls}</div>);

    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reset margins' }));

    expect(resetMargins).toHaveBeenCalledTimes(1);
  });

  it('routes horizontal ruler taps through setMargin with the page width', () => {
    const setMargin = setMarginMock();
    const overlay = overlayFor({ setMargin });
    render(<div>{overlay.ruler}</div>);

    const ruler = screen.getByRole('group', { name: 'Page margins' });
    mockRulerRect(ruler, 420, 28);
    // 105px of 420px = 52.5mm, left of center.
    tapAt(ruler, 'clientX', 105);

    expect(setMargin).toHaveBeenCalledWith('left', 52.5, A4_WIDTH_MM);
  });

  it('routes vertical ruler taps through setMargin with the page height', () => {
    const setMargin = setMarginMock();
    const overlay = overlayFor({ setMargin });
    render(<div>{overlay.sideRuler}</div>);

    const ruler = screen.getByRole('group', {
      name: 'Vertical page margins',
    });
    mockRulerRect(ruler, 28, 594);
    // 148.5px of 594px = 74.25mm, above center.
    tapAt(ruler, 'clientY', 148.5);

    expect(setMargin).toHaveBeenCalledWith('top', 74.25, A4_HEIGHT_MM);
  });
});
