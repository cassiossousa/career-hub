import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { cssRulesFor, printCssFor } from '../../testkit/emotionCss';
import {
  expectFlexColumnWithGap,
  expectNoMarginControls,
  marginSlider,
  nudgeLeftMargin,
  RESUME_MARGIN_SPEC_LABELS,
} from '../../testkit/ResumePdfViewerFixture';
import type { PageMargins } from './pageMargins';
import type { ResumePdfZoomLabels } from './types';
import { ViewerChrome } from './ViewerChrome';

const BODY_TEXT = 'Document body';
const PAGE_SELECTOR = '.resume-print-page';
const PAGES_SELECTOR = '[data-pdf-pages]';
const SCALE_ATTR = 'data-pdf-scale';
const DEFAULT_MARGIN_MM = '14';
const ARIA_VALUE_NOW = 'aria-valuenow';

const ZOOM_LABELS: ResumePdfZoomLabels = {
  group: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Fit width',
};

function renderBodyViewer() {
  render(
    <ViewerChrome>
      <p>{BODY_TEXT}</p>
    </ViewerChrome>,
  );
  return document.querySelector(PAGE_SELECTOR);
}

function renderPagedViewer() {
  render(
    <ViewerChrome pagedContent={<div data-testid="paged">Paged body</div>}>
      <p>Ignored</p>
    </ViewerChrome>,
  );
}

describe('ViewerChrome', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders children inside a print page', () => {
    const page = renderBodyViewer();

    expect(page).toBeInTheDocument();
    expect(page?.textContent).toContain(BODY_TEXT);
  });

  it('invokes the browser print dialog when the label is set', () => {
    const print = jest.spyOn(window, 'print').mockImplementation(() => {});
    render(
      <ViewerChrome printLabel="Print">
        <p>{BODY_TEXT}</p>
      </ViewerChrome>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Print' }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('does not render a button without a print label', () => {
    const { container } = render(
      <ViewerChrome>
        <p>{BODY_TEXT}</p>
      </ViewerChrome>,
    );

    expect(container).toHaveTextContent(BODY_TEXT);
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('renders no controls row when neither printLabel nor controls are set', () => {
    const { container } = render(
      <ViewerChrome>
        <p>{BODY_TEXT}</p>
      </ViewerChrome>,
    );

    // Only the spacing stack inside the paper may exist.
    expect(container.querySelectorAll('.MuiStack-root')).toHaveLength(1);
  });

  it('stacks extra controls under the print button', () => {
    render(
      <ViewerChrome printLabel="Print" controls={<span>Extra</span>}>
        <p>{BODY_TEXT}</p>
      </ViewerChrome>,
    );

    expect(screen.getByRole('button', { name: 'Print' })).toBeInTheDocument();
    expect(screen.getByText('Extra')).toBeInTheDocument();
  });

  it('lays out the gray toolbar above the page', () => {
    render(
      <ViewerChrome printLabel="Print">
        <p>{BODY_TEXT}</p>
      </ViewerChrome>,
    );

    // page -> zoom surface -> scroll box; the toolbar precedes the
    // scroll box and carries the gray boxed surface.
    const scrollBox =
      document.querySelector(PAGE_SELECTOR)?.parentElement?.parentElement;
    const toolbar = scrollBox?.previousElementSibling as HTMLElement;
    expect(toolbar).not.toBeNull();
    expect(toolbar).toHaveAttribute('data-agent-id', 'viewer-toolbar');
    const style = getComputedStyle(toolbar);
    expect(style.marginBottom).toBe('8px');
    expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(style.borderRadius).not.toBe('0px');
    expect(
      toolbar.contains(screen.getByRole('button', { name: 'Print' })),
    ).toBe(true);
  });

  it('stacks paged content in a column with screen gaps', () => {
    renderPagedViewer();

    const wrapper = screen.getByTestId('paged').parentElement;
    expectFlexColumnWithGap(wrapper);
  });

  it('sizes the single page to full width', () => {
    const page = renderBodyViewer();

    expect(getComputedStyle(page as Element).width).toBe('100%');
  });

  it('merges consumer pageSx into the paper styles', () => {
    render(
      <ViewerChrome pageSx={{ backgroundColor: 'rgb(1, 2, 3)' }}>
        <p>{BODY_TEXT}</p>
      </ViewerChrome>,
    );

    const page = document.querySelector(PAGE_SELECTOR);
    expect(getComputedStyle(page as Element).backgroundColor).toBe(
      'rgb(1, 2, 3)',
    );
  });

  it('replaces the single page with paged content when provided', () => {
    renderPagedViewer();

    expect(screen.getByTestId('paged')).toHaveTextContent('Paged body');
    expect(screen.queryByText('Ignored')).not.toBeInTheDocument();
    expect(document.querySelector(PAGE_SELECTOR)).not.toBeInTheDocument();
  });

  it('marks only the paged surface with data-pdf-pages', () => {
    renderPagedViewer();

    const surface = document.querySelector(PAGES_SELECTOR) as HTMLElement;
    expect(surface).not.toBeNull();
    expect(getComputedStyle(surface).width).toBe('210mm');
  });

  it('leaves data-pdf-pages off the single-page surface', () => {
    renderBodyViewer();

    expect(document.querySelector(PAGES_SELECTOR)).toBeNull();
  });

  it('exposes an auto-overflowing scroll box capped at full width', () => {
    renderChrome();

    const scrollBox = document.querySelector(`[${SCALE_ATTR}]`)
      ?.parentElement as HTMLElement;
    const style = getComputedStyle(scrollBox);
    expect(style.overflow).toBe('auto');
    expect(style.maxWidth).toBe('100%');
  });
});

describe('ViewerChrome page surface', () => {
  it('keeps responsive vertical padding on the single page', () => {
    const page = renderBodyViewer();

    // Responsive values land inside @media blocks jsdom won't compute.
    const css = cssRulesFor(page as Element);
    expect(css).toMatch(/padding:\s*20px/);
    expect(css).toMatch(/padding:\s*32px/);
  });

  it('centers the fixed-width paged surface', () => {
    renderPagedViewer();

    const surface = document.querySelector(PAGES_SELECTOR) as HTMLElement;
    const style = getComputedStyle(surface);
    expect(style.marginLeft).toBe('auto');
    expect(style.marginRight).toBe('auto');
  });

  it('drops screen spacing and zoom when printing paged content', () => {
    renderPagedViewer();

    const pagedWrap = screen.getByTestId('paged').parentElement as HTMLElement;
    const surface = document.querySelector(PAGES_SELECTOR) as HTMLElement;

    expect(printCssFor(pagedWrap)).toMatch(/gap:\s*0/);
    expect(printCssFor(surface)).toMatch(/zoom:\s*1/);
  });
});

function renderChrome(paged = false, withMargins = false) {
  return render(
    <ViewerChrome
      zoomLabels={ZOOM_LABELS}
      marginLabels={withMargins ? RESUME_MARGIN_SPEC_LABELS : undefined}
      pagedContent={paged ? <div data-testid="paged" /> : undefined}
    >
      {paged ? undefined : <p>{BODY_TEXT}</p>}
    </ViewerChrome>,
  );
}

function scaleAttr() {
  return document.querySelector(`[${SCALE_ATTR}]`)?.getAttribute(SCALE_ATTR);
}

describe('ViewerChrome zoom', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(globalThis, 'ResizeObserver');
  });

  it('renders no zoom controls without labels', () => {
    renderBodyViewer();

    expect(screen.queryByRole('group', { name: 'Zoom' })).toBeNull();
    expect(document.querySelector(`[${SCALE_ATTR}]`)).not.toBeNull();
  });

  it('scopes keyboard zoom to a focusable document region only when enabled', () => {
    const { unmount } = renderChrome();
    const scrollBox = document.querySelector(`[${SCALE_ATTR}]`)
      ?.parentElement as HTMLElement;

    expect(scrollBox).toHaveAttribute('role', 'document');
    expect(scrollBox).toHaveAttribute('tabindex', '0');
    unmount();

    renderBodyViewer();
    const plainBox = document.querySelector(`[${SCALE_ATTR}]`)
      ?.parentElement as HTMLElement;
    expect(plainBox).not.toHaveAttribute('role');
    expect(plainBox).not.toHaveAttribute('tabindex');
  });

  it('renders zoom controls and a live percent when labels are set', () => {
    renderChrome();

    expect(screen.getByRole('group', { name: 'Zoom' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Fit width' })).toBeEnabled();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(scaleAttr()).toBe('1');
  });

  it('zooms the single page in and back out via the controls', () => {
    renderChrome();

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(scaleAttr()).toBe('1.25');
    expect(screen.getByText('125%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(scaleAttr()).toBe('1');
  });

  it('returns to fit scale via the fit button', () => {
    jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(397);
    renderChrome(true);

    // Fit scale for a 397px container vs ~794px A4 is roughly half.
    const fitScale = Number(scaleAttr());
    expect(fitScale).toBeGreaterThan(0.4);
    expect(fitScale).toBeLessThan(0.55);
    expect(document.querySelector(PAGES_SELECTOR)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(Number(scaleAttr())).toBeGreaterThan(fitScale);

    fireEvent.click(screen.getByRole('button', { name: 'Fit width' }));
    expect(Number(scaleAttr())).toBeCloseTo(fitScale, 5);
  });

  it('keeps fit scale at 1 when the container reports zero width', () => {
    // jsdom reports 0 clientWidth - fit must stay unscaled until layout.
    renderChrome(true);

    expect(scaleAttr()).toBe('1');
  });

  it('updates fit scale when the container resizes', () => {
    let width = 397;
    jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(() => width);
    renderChrome(true);

    const before = scaleAttr();
    width = 1200;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    expect(scaleAttr()).toBe('1');
    expect(scaleAttr()).not.toBe(before);
  });

  it('tracks container resizes through ResizeObserver when available', () => {
    const observe = jest.fn();
    const disconnect = jest.fn();
    let notify: (() => void) | undefined;
    class MockResizeObserver {
      observe = observe;
      unobserve = jest.fn();
      disconnect = disconnect;
      constructor(callback: () => void) {
        notify = callback;
      }
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: MockResizeObserver,
    });
    let width = 397;
    jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(() => width);

    const { unmount } = renderChrome(true);

    expect(observe).toHaveBeenCalledTimes(1);
    const before = scaleAttr();

    width = 1200;
    act(() => {
      notify?.();
    });

    expect(scaleAttr()).toBe('1');
    expect(scaleAttr()).not.toBe(before);

    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});

describe('ViewerChrome margins', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(globalThis, 'ResizeObserver');
  });

  it('renders the ruler and an enabled reset inside the toolbar for paged content', () => {
    renderChrome(true, true);

    expect(
      screen.getByRole('group', { name: 'Page margins' }),
    ).toBeInTheDocument();
    expect(marginSlider('Left margin')).toHaveAttribute(
      ARIA_VALUE_NOW,
      DEFAULT_MARGIN_MM,
    );
    expect(
      screen.getByRole('button', { name: 'More options' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    expect(
      screen.getByRole('menuitem', { name: 'Reset margins' }),
    ).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('renders the vertical ruler beside paged content only', () => {
    renderChrome(true, true);

    expect(
      screen.getByRole('group', { name: 'Vertical page margins' }),
    ).toBeInTheDocument();
    expect(marginSlider('Top margin')).toHaveAttribute(
      ARIA_VALUE_NOW,
      DEFAULT_MARGIN_MM,
    );
    expect(marginSlider('Bottom margin')).toHaveAttribute(
      ARIA_VALUE_NOW,
      DEFAULT_MARGIN_MM,
    );
  });

  it('reveals the ruler for continuous content once the width is known', () => {
    renderChrome(false, true);

    // jsdom reports 0 width until a resize notification arrives.
    expect(screen.queryByRole('group', { name: 'Page margins' })).toBeNull();

    jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(794);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    expect(
      screen.getByRole('group', { name: 'Page margins' }),
    ).toBeInTheDocument();
    // The vertical ruler is paged-only: continuous pages have no fixed
    // height to measure top/bottom margins against.
    expect(
      screen.queryByRole('group', { name: 'Vertical page margins' }),
    ).toBeNull();
  });

  it('applies controlled margins to the single-page padding', () => {
    const margins: PageMargins = {
      leftMm: 30,
      rightMm: 10,
      topMm: 14,
      bottomMm: 14,
    };
    render(
      <ViewerChrome marginLabels={RESUME_MARGIN_SPEC_LABELS} margins={margins}>
        <p>{BODY_TEXT}</p>
      </ViewerChrome>,
    );

    const page = document.querySelector(PAGE_SELECTOR) as HTMLElement;
    expect(getComputedStyle(page).paddingLeft).toBe('30mm');
    expect(getComputedStyle(page).paddingRight).toBe('10mm');

    const css = cssRulesFor(page);
    expect(css).toMatch(/padding-top:\s*20px/);
    expect(css).toMatch(/padding-bottom:\s*20px/);
  });

  it('enables reset after a keyboard adjustment and restores defaults', () => {
    renderChrome(true, true);
    const left = nudgeLeftMargin();

    expect(left).toHaveAttribute(ARIA_VALUE_NOW, '15');

    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    const reset = screen.getByRole('menuitem', { name: 'Reset margins' });
    expect(reset).not.toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(reset);

    expect(left).toHaveAttribute(ARIA_VALUE_NOW, DEFAULT_MARGIN_MM);
    expect(
      screen.queryByRole('menuitem', { name: 'Reset margins' }),
    ).not.toBeInTheDocument();
  });

  it('renders no ruler or reset without margin labels', () => {
    render(
      <ViewerChrome pagedContent={<div data-testid="paged" />}>
        <p>Ignored</p>
      </ViewerChrome>,
    );

    expectNoMarginControls();
  });
});
