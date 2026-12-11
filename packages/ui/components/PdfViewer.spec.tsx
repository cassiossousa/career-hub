import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { PdfViewer } from './PdfViewer';

describe('PdfViewer', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders children inside a print page', () => {
    render(
      <PdfViewer>
        <p>Document body</p>
      </PdfViewer>,
    );

    const page = document.querySelector('.resume-print-page');
    expect(page).toBeInTheDocument();
    expect(page?.textContent).toContain('Document body');
  });

  it('invokes the browser print dialog when the label is set', () => {
    const print = jest.spyOn(window, 'print').mockImplementation(() => {});
    render(
      <PdfViewer printLabel="Print">
        <p>Document body</p>
      </PdfViewer>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Print' }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('does not render a button without a print label', () => {
    const { container } = render(
      <PdfViewer>
        <p>Document body</p>
      </PdfViewer>,
    );

    expect(container).toHaveTextContent('Document body');
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('replaces the single page with paged content when provided', () => {
    render(
      <PdfViewer pagedContent={<div data-testid="paged">Paged body</div>}>
        <p>Ignored</p>
      </PdfViewer>,
    );

    expect(screen.getByTestId('paged')).toHaveTextContent('Paged body');
    expect(screen.queryByText('Ignored')).not.toBeInTheDocument();
    expect(
      document.querySelector('.resume-print-page'),
    ).not.toBeInTheDocument();
  });
});
