import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { ViewerChrome } from './ViewerChrome';

const BODY_TEXT = 'Document body';
const PAGE_SELECTOR = '.resume-print-page';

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

    const row = document.querySelector(PAGE_SELECTOR)?.previousElementSibling;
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
});
