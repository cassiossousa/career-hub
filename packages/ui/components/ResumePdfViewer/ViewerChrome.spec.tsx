import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import type { ResumePdfZoomLabels } from './types';
import { ViewerChrome } from './ViewerChrome';

const BODY_TEXT = 'Document body';
const PAGE_SELECTOR = '.resume-print-page';
const PAGES_SELECTOR = '[data-pdf-pages]';
const SCALE_ATTR = 'data-pdf-scale';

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

  it('lays out the controls column above the page', () => {
    render(
      <ViewerChrome printLabel="Print">
        <p>{BODY_TEXT}</p>
      </ViewerChrome>,
    );

    // page -> zoom surface -> scroll box; the controls row precedes the
    // scroll box.
    const scrollBox =
      document.querySelector(PAGE_SELECTOR)?.parentElement?.parentElement;
    const row = scrollBox?.previousElementSibling;
    expect(row).not.toBeNull();
    const style = getComputedStyle(row as Element);
    expect(style.marginBottom).toBe('8px');
    expect(style.flexDirection).toBe('column');
    expect(style.alignItems).toBe('flex-start');
  });

  it('stacks paged content in a column with screen gaps', () => {
    renderPagedViewer();

    const wrapper = screen.getByTestId('paged').parentElement;
    const style = getComputedStyle(wrapper as Element);
    expect(style.display).toBe('flex');
    expect(style.flexDirection).toBe('column');
    expect(style.gap).toBe('24px');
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
    renderZoomed();

    const scrollBox = document.querySelector(`[${SCALE_ATTR}]`)
      ?.parentElement as HTMLElement;
    const style = getComputedStyle(scrollBox);
    expect(style.overflow).toBe('auto');
    expect(style.maxWidth).toBe('100%');
  });
});

function renderZoomed(paged = false) {
  return render(
    <ViewerChrome
      zoomLabels={ZOOM_LABELS}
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
    const { unmount } = renderZoomed();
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
    renderZoomed();

    expect(screen.getByRole('group', { name: 'Zoom' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Fit width' })).toBeEnabled();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(scaleAttr()).toBe('1');
  });

  it('zooms the single page in and back out via the controls', () => {
    renderZoomed();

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
    renderZoomed(true);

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
    renderZoomed(true);

    expect(scaleAttr()).toBe('1');
  });

  it('updates fit scale when the container resizes', () => {
    let width = 397;
    jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(() => width);
    renderZoomed(true);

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

    const { unmount } = renderZoomed(true);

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
