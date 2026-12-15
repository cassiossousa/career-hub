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

    const scaled = document.querySelector('[data-pdf-pages]');
    expect(scaled).not.toBeNull();
    const scale = Number(scaled?.getAttribute('data-pdf-scale') ?? '1');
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

    const scaled = document.querySelector('[data-pdf-pages]');
    expect(scaled?.getAttribute('data-pdf-scale')).toBe('1');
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
