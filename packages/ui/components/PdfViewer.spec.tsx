import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { PdfViewer } from './PdfViewer';

const BODY_TEXT = 'Document body';
const PAGE_SELECTOR = '.resume-print-page';

describe('PdfViewer', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders children inside a print page', () => {
    render(
      <PdfViewer>
        <p>{BODY_TEXT}</p>
      </PdfViewer>,
    );

    const page = document.querySelector(PAGE_SELECTOR);
    expect(page).toBeInTheDocument();
    expect(page?.textContent).toContain(BODY_TEXT);
  });

  it('invokes the browser print dialog when the label is set', () => {
    const print = jest.spyOn(window, 'print').mockImplementation(() => {});
    render(
      <PdfViewer printLabel="Print">
        <p>{BODY_TEXT}</p>
      </PdfViewer>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Print' }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('does not render a button without a print label', () => {
    const { container } = render(
      <PdfViewer>
        <p>{BODY_TEXT}</p>
      </PdfViewer>,
    );

    expect(container).toHaveTextContent(BODY_TEXT);
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('renders no controls row when neither printLabel nor controls are set', () => {
    const { container } = render(
      <PdfViewer>
        <p>{BODY_TEXT}</p>
      </PdfViewer>,
    );

    // Only the spacing stack inside the paper may exist.
    expect(container.querySelectorAll('.MuiStack-root')).toHaveLength(1);
  });

  it('renders extra controls next to the print button', () => {
    render(
      <PdfViewer printLabel="Print" controls={<span>Extra</span>}>
        <p>{BODY_TEXT}</p>
      </PdfViewer>,
    );

    expect(screen.getByRole('button', { name: 'Print' })).toBeInTheDocument();
    expect(screen.getByText('Extra')).toBeInTheDocument();
  });

  it('lays out the controls row above the page', () => {
    render(
      <PdfViewer printLabel="Print">
        <p>{BODY_TEXT}</p>
      </PdfViewer>,
    );

    const row = document.querySelector(PAGE_SELECTOR)?.previousElementSibling;
    expect(row).not.toBeNull();
    const style = getComputedStyle(row as Element);
    expect(style.marginBottom).toBe('8px');
    expect(style.justifyContent).toBe('flex-start');
    expect(style.alignItems).toBe('center');
  });

  it('stacks paged content in a column with screen gaps', () => {
    render(
      <PdfViewer pagedContent={<div data-testid="paged">Paged body</div>}>
        <p>Ignored</p>
      </PdfViewer>,
    );

    const wrapper = screen.getByTestId('paged').parentElement;
    const style = getComputedStyle(wrapper as Element);
    expect(style.display).toBe('flex');
    expect(style.flexDirection).toBe('column');
    expect(style.gap).toBe('24px');
  });

  it('sizes the single page to full width', () => {
    render(
      <PdfViewer>
        <p>{BODY_TEXT}</p>
      </PdfViewer>,
    );

    const page = document.querySelector(PAGE_SELECTOR);
    expect(getComputedStyle(page as Element).width).toBe('100%');
  });

  it('merges consumer pageSx into the paper styles', () => {
    render(
      <PdfViewer pageSx={{ backgroundColor: 'rgb(1, 2, 3)' }}>
        <p>{BODY_TEXT}</p>
      </PdfViewer>,
    );

    const page = document.querySelector(PAGE_SELECTOR);
    expect(getComputedStyle(page as Element).backgroundColor).toBe(
      'rgb(1, 2, 3)',
    );
  });

  it('replaces the single page with paged content when provided', () => {
    render(
      <PdfViewer pagedContent={<div data-testid="paged">Paged body</div>}>
        <p>Ignored</p>
      </PdfViewer>,
    );

    expect(screen.getByTestId('paged')).toHaveTextContent('Paged body');
    expect(screen.queryByText('Ignored')).not.toBeInTheDocument();
    expect(document.querySelector(PAGE_SELECTOR)).not.toBeInTheDocument();
  });
});
