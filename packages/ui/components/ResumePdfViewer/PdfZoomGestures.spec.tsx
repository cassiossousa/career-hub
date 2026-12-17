import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { ResumePdfZoomLabels } from './types';
import { ViewerChrome } from './ViewerChrome';

const ZOOM_LABELS: ResumePdfZoomLabels = {
  group: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Fit width',
};

const SCALE_ATTR = 'data-pdf-scale';

function renderViewer(children?: ReactNode) {
  render(
    <ViewerChrome zoomLabels={ZOOM_LABELS}>
      {children ?? <p>Body</p>}
    </ViewerChrome>,
  );
  const surface = document.querySelector(`[${SCALE_ATTR}]`);
  // scroll container is the surface's parent.
  return surface?.parentElement as HTMLElement;
}

function scaleAttr() {
  return document.querySelector(`[${SCALE_ATTR}]`)?.getAttribute(SCALE_ATTR);
}

describe('pdf zoom gestures', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('zooms in on ctrl+wheel and ignores plain wheel', () => {
    const node = renderViewer();

    fireEvent.wheel(node, { deltaY: 120 });
    expect(scaleAttr()).toBe('1');

    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });
    expect(Number(scaleAttr())).toBeGreaterThan(1);
  });

  it('zooms out on cmd+wheel', () => {
    const node = renderViewer();

    fireEvent.wheel(node, { metaKey: true, deltaY: 120 });

    expect(Number(scaleAttr())).toBeLessThan(1);
  });

  it('zooms via keyboard when the document surface is focused', () => {
    const node = renderViewer();
    node.focus();
    expect(document.activeElement).toBe(node);

    fireEvent.keyDown(node, { key: '+' });
    expect(scaleAttr()).toBe('1.25');

    fireEvent.keyDown(node, { key: '-' });
    expect(scaleAttr()).toBe('1');

    fireEvent.keyDown(node, { key: '0', ctrlKey: true });
    expect(scaleAttr()).toBe('1');
  });

  it('ignores keyboard shortcuts originating in form fields', () => {
    const node = renderViewer(
      <>
        <input aria-label="field" />
        <p>Body</p>
      </>,
    );
    const input = screen.getByLabelText('field');
    input.focus();

    fireEvent.keyDown(input, { key: '+' });

    expect(scaleAttr()).toBe('1');
    expect(node).toBeTruthy();
  });

  it('does not attach gesture listeners when zoom labels are absent', () => {
    render(
      <ViewerChrome>
        <p>Body</p>
      </ViewerChrome>,
    );
    const surface = document.querySelector(`[${SCALE_ATTR}]`);
    const node = surface?.parentElement as HTMLElement;

    fireEvent.wheel(node, { ctrlKey: true, deltaY: -120 });
    fireEvent.keyDown(node, { key: '+' });

    expect(scaleAttr()).toBe('1');
  });
});
