import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { printCssFor } from '../../testkit/emotionCss';
import {
  FULL_DOCUMENT,
  RESUME_PDF_SPEC_LABELS,
  renderDocumentTwice,
} from '../../testkit/ResumePdfViewerFixture';
import { ResumePdfViewer } from './ResumePdfViewer';

describe('ResumePdfViewer - print CSS', () => {
  it('keeps the print chrome resets when pageSx adds its own print overrides', () => {
    // Regression: spreading `pageSx` after `resumePrintPageSx` used to
    // replace the whole '@media print' block, so border/box-shadow/
    // box-decoration-break resets were lost and the paper border printed
    // as a bar at the top of page 1 and again at the end of the last page.
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        pageSx={{
          maxWidth: 768,
          p: 4,
          '@media print': { p: '14mm', maxWidth: 'none', m: 0 },
        }}
      />,
    );

    const paper = document.querySelector('.resume-print-page');
    expect(paper).not.toBeNull();

    const paperPrintCss = printCssFor(paper as Element);

    expect(paperPrintCss).not.toBe('');
    expect(paperPrintCss).toMatch(/border:\s*0/);
    expect(paperPrintCss).toMatch(/box-shadow:\s*none/);
    expect(paperPrintCss).toMatch(/box-decoration-break:\s*clone/);
    // The consumer's own print overrides must survive the merge.
    expect(paperPrintCss).toMatch(/padding:\s*14mm/);
    expect(paperPrintCss).toMatch(/max-width:\s*none/);
  });

  it('keeps link labels as the only visible text so PDF links stay clean anchors', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.textContent).not.toContain('(http');
    }
    expect(document.querySelector('[data-print-url]')).toBeNull();
  });

  it('renders byte-identical markup every time for the same document', () => {
    const { firstHtml, secondHtml } = renderDocumentTwice({
      printLabel: 'Download PDF',
    });

    expect(secondHtml).toBe(firstHtml);
  });

  it('renders byte-identical multi-page markup every time for the same document', () => {
    const { firstHtml, secondHtml } = renderDocumentTwice({
      mode: 'multi-page',
    });

    expect(secondHtml).toBe(firstHtml);
  });
});
