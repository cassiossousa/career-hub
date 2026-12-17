import { Button, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { PdfZoom } from './pdfZoom';
import type { ResumePdfZoomLabels } from './types';

function ZoomButton({
  'data-agent-id': agentId,
  label,
  onClick,
  children,
}: {
  'data-agent-id': string;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      size="small"
      variant="outlined"
      aria-label={label}
      data-agent-id={agentId}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function ZoomPercent({ percent }: { percent: number }) {
  return (
    <Typography
      variant="caption"
      aria-live="polite"
      data-agent-id="zoom-percent"
      sx={{ color: 'text.secondary', minWidth: '3.5em', textAlign: 'center' }}
    >
      {percent}%
    </Typography>
  );
}

/**
 * PDF-reader zoom controls: zoom out, live percentage readout, zoom in,
 * and a fit reset. Rendered only when the consumer passes zoom labels.
 */
export function PdfZoomControls({
  labels,
  zoom,
}: {
  labels: ResumePdfZoomLabels;
  zoom: PdfZoom;
}) {
  return (
    <Stack
      direction="row"
      spacing={0.5}
      role="group"
      aria-label={labels.group}
      data-agent-id="zoom-controls"
      sx={{ alignItems: 'center' }}
    >
      <ZoomButton
        data-agent-id="zoom-out"
        label={labels.zoomOut}
        onClick={zoom.zoomOut}
      >
        −
      </ZoomButton>
      <ZoomPercent percent={zoom.percent} />
      <ZoomButton
        data-agent-id="zoom-in"
        label={labels.zoomIn}
        onClick={zoom.zoomIn}
      >
        +
      </ZoomButton>
      <Button
        size="small"
        variant="outlined"
        data-agent-id="zoom-fit"
        onClick={zoom.resetFit}
      >
        {labels.fit}
      </Button>
    </Stack>
  );
}
