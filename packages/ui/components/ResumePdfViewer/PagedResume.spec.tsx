import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
import { act } from 'react';
import { PagedResume } from './PagedResume';
import type { ResumePdfDocument } from './types';
import { RESUME_PDF_SPEC_LABELS } from './ViewerSpecFixture';

function experienceEntry(company: string) {
  return {
    company,
    role: 'Engineer',
    period: '2020 - Present',
    bullets: ['Did things'],
  };
}

const PAGED_NAME = 'Paged Person';
const NEW_NAME = 'New Person';
const PAGE_SELECTOR = '.resume-print-page';
const PAGES_BOX_SELECTOR = '[data-pdf-pages]';
const SCALE_ATTR = 'data-pdf-scale';

const DOCUMENT: ResumePdfDocument = {
  schemaVersion: 1,
  basics: { fullName: PAGED_NAME, links: [] },
  summary: 'Summary text.',
  experience: [
    experienceEntry('Alpha'),
    experienceEntry('Beta'),
    experienceEntry('Gamma'),
    experienceEntry('Delta'),
  ],
  languages: [{ name: 'English' }],
};

function renderPaged(document: ResumePdfDocument = DOCUMENT) {
  return render(
    <PagedResume document={document} labels={RESUME_PDF_SPEC_LABELS} />,
  );
}

describe('PagedResume rendering', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(globalThis, 'ResizeObserver');
  });

  it('measures the document and renders it inside A4 page papers', () => {
    renderPaged();

    const pages = document.querySelectorAll(PAGE_SELECTOR);
    expect(pages.length).toBeGreaterThanOrEqual(1);
    expect(pages[0]?.textContent).toContain(PAGED_NAME);
    expect(pages[0]?.textContent).toContain('Alpha');
  });

  it('splits long sections across pages without repeating titles', () => {
    // jsdom reports 0 for every offsetHeight; stub deterministic heights so
    // the packer must break the experience section mid-list.
    jest
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        if (this.hasAttribute('data-pdf-probe')) return 2000;
        if (this.tagName === 'SECTION') return 1200;
        if (this.tagName === 'ARTICLE') return 600;
        if (this.hasAttribute('data-pdf-block')) return 400;
        return 100;
      });

    renderPaged();

    const pages = document.querySelectorAll(PAGE_SELECTOR);
    expect(pages.length).toBeGreaterThan(1);
    // The section title renders once, before the first entry -
    // continuations use the bare variant and never repeat it.
    const text = document.body.textContent;
    expect(text.match(/Experience/g) ?? []).toHaveLength(1);
    expect(text.indexOf('Experience')).toBeLessThan(text.indexOf('Alpha'));
    // Every entry still lands on some page.
    for (const company of ['Alpha', 'Beta', 'Gamma', 'Delta']) {
      expect(document.body.textContent).toContain(company);
    }
  });

  it('renders fixed A4 chrome on each page', () => {
    renderPaged();

    const page = document.querySelector(PAGE_SELECTOR) as HTMLElement;
    const style = getComputedStyle(page);
    expect(style.width).toBe('210mm');
    expect(style.minHeight).toBe('297mm');
    expect(style.paddingTop).toBe('14mm');
  });

  it('scales pages down to fit a container narrower than A4', () => {
    // jsdom reports 0 widths; stub a narrow container so the scaler must
    // zoom the fixed-width pages instead of letting them reflow.
    jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(397);

    renderPaged();

    const scaled = document.querySelector(PAGES_BOX_SELECTOR);
    expect(scaled).not.toBeNull();
    const scale = Number(scaled?.getAttribute(SCALE_ATTR) ?? '1');
    // 397px container vs ~793.7px A4 width -> roughly half scale.
    expect(scale).toBeGreaterThan(0.4);
    expect(scale).toBeLessThan(0.55);
    // Pages keep their true A4 width - scaling is visual, not reflow.
    const page = document.querySelector(PAGE_SELECTOR) as HTMLElement;
    expect(getComputedStyle(page).width).toBe('210mm');
  });

  it('does not scale pages when the container fits A4', () => {
    jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(1200);

    renderPaged();

    const scaled = document.querySelector(PAGES_BOX_SELECTOR);
    expect(scaled?.getAttribute(SCALE_ATTR)).toBe('1');
  });

  it('re-packs pages when the viewport resizes', () => {
    let probeHeight = 1000;
    jest
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        if (this.hasAttribute('data-pdf-probe')) return probeHeight;
        return 100;
      });
    const addListener = jest.spyOn(window, 'addEventListener');

    renderPaged();

    expect(addListener).toHaveBeenCalledWith('resize', expect.any(Function));
    // Both the fit scaler and the re-packer register a resize listener;
    // a missing registration means pages stop re-laying-out on resize.
    const resizeRegistrations = addListener.mock.calls.filter(
      ([type]) => type === 'resize',
    );
    expect(resizeRegistrations.length).toBeGreaterThanOrEqual(2);
    const pagesBefore = document.querySelectorAll(PAGE_SELECTOR).length;

    probeHeight = 150;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    const pagesAfter = document.querySelectorAll(PAGE_SELECTOR).length;
    expect(pagesAfter).toBeGreaterThan(pagesBefore);
  });

  it('removes the resize listener on unmount', () => {
    const removeListener = jest.spyOn(window, 'removeEventListener');
    const { unmount } = renderPaged();

    unmount();

    expect(removeListener).toHaveBeenCalledWith('resize', expect.any(Function));
    const resizeRemovals = removeListener.mock.calls.filter(
      ([type]) => type === 'resize',
    );
    expect(resizeRemovals.length).toBeGreaterThanOrEqual(2);
  });
});

describe('PagedResume scaling', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(globalThis, 'ResizeObserver');
  });

  it('keeps scale at 1 when the container reports zero width', () => {
    // jsdom reports 0 for clientWidth - the scaler must treat that as
    // "not laid out yet" and stay unscaled instead of zooming to 0.
    renderPaged();

    const scaled = document.querySelector(PAGES_BOX_SELECTOR);
    expect(scaled?.getAttribute(SCALE_ATTR)).toBe('1');
  });

  it('lays pages out in a fixed-width flex column', () => {
    renderPaged();

    const pages = document.querySelector(PAGES_BOX_SELECTOR) as HTMLElement;
    const style = getComputedStyle(pages);
    expect(style.width).toBe('210mm');
    expect(style.display).toBe('flex');
    expect(style.flexDirection).toBe('column');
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

    const { unmount } = renderPaged();

    expect(observe).toHaveBeenCalledTimes(1);
    const scaled = document.querySelector(PAGES_BOX_SELECTOR);
    const scaleBefore = scaled?.getAttribute(SCALE_ATTR);

    width = 1200;
    act(() => {
      notify?.();
    });

    expect(scaled?.getAttribute(SCALE_ATTR)).not.toBe(scaleBefore);
    expect(scaled?.getAttribute(SCALE_ATTR)).toBe('1');

    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});

const PROJECTS_DOCUMENT: ResumePdfDocument = {
  schemaVersion: 1,
  basics: { fullName: 'Project Person', links: [] },
  projects: [0, 1, 2, 3].map((index) => ({
    title: `Project ${index}`,
    highlights: ['Did a thing'],
  })),
};

describe('PagedResume columns layout', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('packs two-column project rows without double-counting heights', () => {
    // jsdom reports 0 heights; stub deterministic ones: a 300px page, a
    // 40px section head, 200px of grid content in 100px rows. Per-entry
    // measurement would charge 100px per project (plus gaps) and spill
    // rows onto extra pages; row packing keeps pairs atomic.
    jest
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        if (this.hasAttribute('data-pdf-probe')) return 300;
        if (this.tagName === 'SECTION') return 240;
        const className = String(this.className);
        if (className.includes('MuiGrid-container')) return 200;
        if (className.includes('MuiGrid')) return 100;
        if (this.hasAttribute('data-pdf-block')) return 50;
        return 10;
      });

    render(
      <PagedResume
        document={PROJECTS_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        projectLayout="columns"
      />,
    );

    const pages = document.querySelectorAll(PAGE_SELECTOR);
    expect(pages).toHaveLength(2);
    for (const index of [0, 1, 2, 3]) {
      expect(document.body.textContent).toContain(`Project ${index}`);
    }
  });
});

describe('PagedResume updates', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('re-measures when the document changes', () => {
    const { rerender } = render(
      <PagedResume document={DOCUMENT} labels={RESUME_PDF_SPEC_LABELS} />,
    );
    expect(document.body.textContent).toContain(PAGED_NAME);

    rerender(
      <PagedResume
        document={{
          ...DOCUMENT,
          basics: { fullName: NEW_NAME, links: [] },
        }}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    // The updated document must be re-measured into real pages again,
    // not left stuck on the hidden measuring pass.
    expect(document.querySelector(PAGE_SELECTOR)).not.toBeNull();
    expect(document.body.textContent).toContain(NEW_NAME);
    expect(document.body.textContent).not.toContain(PAGED_NAME);
  });
});
