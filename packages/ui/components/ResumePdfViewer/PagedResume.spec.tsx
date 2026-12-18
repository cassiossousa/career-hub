import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
import { act } from 'react';
import {
  expectFlexColumnWithGap,
  RESUME_PDF_SPEC_LABELS,
} from '../../testkit/ResumePdfViewerFixture';
import { PagedResume } from './PagedResume';
import type { ResumePdfDocument } from './types';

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

function stubOffsetHeight(impl: (el: HTMLElement) => number) {
  jest
    .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
    .mockImplementation(function (this: HTMLElement) {
      return impl(this);
    });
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

  it('applies top/bottom margins as real page padding', () => {
    render(
      <PagedResume
        document={DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        margins={{
          leftMm: 20,
          rightMm: 20,
          topMm: 30,
          bottomMm: 25,
        }}
      />,
    );

    const page = document.querySelector(PAGE_SELECTOR) as HTMLElement;
    const style = getComputedStyle(page);
    expect(style.paddingTop).toBe('30mm');
    expect(style.paddingBottom).toBe('25mm');
    expect(style.paddingLeft).toBe('20mm');
    expect(style.paddingRight).toBe('20mm');
  });

  it('marks only the last page and stacks pages in a gapped column', () => {
    stubOffsetHeight((el) => {
      if (el.hasAttribute('data-pdf-probe')) return 300;
      if (el.tagName === 'SECTION') return 240;
      if (el.hasAttribute('data-pdf-block')) return 200;
      return 50;
    });

    renderPaged();

    const pages = [...document.querySelectorAll(PAGE_SELECTOR)];
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.at(-1)?.hasAttribute('data-last-page')).toBe(true);
    for (const page of pages.slice(0, -1)) {
      expect(page.hasAttribute('data-last-page')).toBe(false);
    }

    expectFlexColumnWithGap(pages[0]?.parentElement ?? null);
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
    // The re-packer registers a resize listener; a missing registration
    // means pages stop re-laying-out on resize.
    const resizeRegistrations = addListener.mock.calls.filter(
      ([type]) => type === 'resize',
    );
    expect(resizeRegistrations.length).toBeGreaterThanOrEqual(1);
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
    expect(resizeRemovals.length).toBeGreaterThanOrEqual(1);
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
    stubOffsetHeight((el) => {
      if (el.hasAttribute('data-pdf-probe')) return 300;
      if (el.tagName === 'SECTION') return 240;
      const className = el.className;
      if (className.includes('MuiGrid-container')) return 200;
      if (className.includes('MuiGrid')) return 100;
      if (el.hasAttribute('data-pdf-block')) return 50;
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

const LINKED_DOCUMENT: ResumePdfDocument = {
  schemaVersion: 1,
  basics: {
    fullName: 'Linked Person',
    links: [{ label: 'Site', url: 'https://example.com' }],
  },
  projects: [
    {
      title: 'Sample project',
      repoUrl: 'https://example.com/repo',
      demoUrl: 'https://example.com/demo',
      highlights: ['Shipped it'],
    },
  ],
};

describe('PagedResume output modes', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders plain URL text and omits project links in print mode', () => {
    render(
      <PagedResume
        document={LINKED_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        outputMode="print"
      />,
    );

    expect(document.body.textContent).toContain('https://example.com');
    expect(document.body.querySelector('a')).toBeNull();
    expect(document.body.textContent).toContain('Sample project');
    expect(document.body.textContent).not.toContain('Repository');
    expect(document.body.textContent).not.toContain('Demo');
  });

  it('keeps anchored links by default', () => {
    render(
      <PagedResume
        document={LINKED_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    expect(document.body.querySelector('a')).not.toBeNull();
    expect(document.body.textContent).toContain('Repository');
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
