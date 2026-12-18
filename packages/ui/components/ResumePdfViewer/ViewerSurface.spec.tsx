import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { PageMargins } from './pageMargins';
import { PageSurface } from './ViewerSurface';

const SIDE_RULER = <div data-testid="side-ruler" />;
const PAGED_BODY = <div data-testid="paged-body" />;

const MARGINS: PageMargins = {
  leftMm: 30,
  rightMm: 10,
  topMm: 14,
  bottomMm: 14,
};

function renderPaged(sideRuler?: ReactNode) {
  return render(
    <PageSurface
      paged
      scale={1}
      sideRuler={sideRuler}
      pagedContent={PAGED_BODY}
    />,
  );
}

function pagedSurface() {
  return document.querySelector('[data-pdf-pages]') as HTMLElement;
}

describe('PageSurface paged layout', () => {
  it('keeps the fixed 210mm width when no side ruler is present', () => {
    renderPaged();

    const style = getComputedStyle(pagedSurface());
    expect(style.width).toBe('210mm');
    expect(style.marginLeft).toBe('auto');
    expect(style.marginRight).toBe('auto');
    expect(screen.queryByTestId('side-ruler')).toBeNull();
  });

  it('grows to fit the side ruler inside a flex row when present', () => {
    renderPaged(SIDE_RULER);

    const style = getComputedStyle(pagedSurface());
    expect(style.width).toBe('max-content');
    expect(style.marginLeft).toBe('auto');
    expect(style.marginRight).toBe('auto');

    const ruler = screen.getByTestId('side-ruler');
    const row = ruler.parentElement as HTMLElement;
    expect(getComputedStyle(row).display).toBe('flex');
    expect(getComputedStyle(row).alignItems).toBe('flex-start');

    const column = ruler.nextElementSibling as HTMLElement;
    expect(getComputedStyle(column).minWidth).toBe('0');
    expect(column).toContainElement(screen.getByTestId('paged-body'));
  });
});

describe('PageSurface single page', () => {
  it('applies lateral margins as real padding', () => {
    render(
      <PageSurface paged={false} scale={1} margins={MARGINS}>
        <p>Body</p>
      </PageSurface>,
    );

    const page = document.querySelector('.resume-print-page') as HTMLElement;
    const style = getComputedStyle(page);
    expect(style.paddingLeft).toBe('30mm');
    expect(style.paddingRight).toBe('10mm');
    expect(document.querySelector('[data-pdf-pages]')).toBeNull();
  });
});
