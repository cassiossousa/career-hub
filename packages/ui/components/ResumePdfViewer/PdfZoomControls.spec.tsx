import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { PdfZoomControls } from './PdfZoomControls';
import { usePdfZoom } from './pdfZoom';
import type { ResumePdfZoomLabels } from './types';

const LABELS: ResumePdfZoomLabels = {
  group: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Fit width',
};

function Harness({ fitScale = 0.6 }: { fitScale?: number }) {
  const zoom = usePdfZoom(fitScale);
  return <PdfZoomControls labels={LABELS} zoom={zoom} />;
}

describe('PdfZoomControls', () => {
  it('renders zoom out, percent, zoom in, and fit controls', () => {
    render(<Harness />);

    expect(screen.getByRole('group', { name: 'Zoom' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Fit width' })).toBeEnabled();
    expect(screen.getByText('60%')).toBeInTheDocument();
  });

  it('updates the percentage when zooming', () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));

    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('returns to the fit percentage via the fit button', () => {
    render(<Harness fitScale={0.5} />);

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fit width' }));

    expect(screen.getByText('50%')).toBeInTheDocument();
  });
});
