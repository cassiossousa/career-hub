import { Box, Button, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { PdfZoom } from './pdfZoom';
import type { ResumePdfZoomLabels } from './types';

const CLUSTER_SX = {
  display: 'inline-flex',
  alignItems: 'center',
  border: 1,
  borderColor: 'divider',
  borderRadius: 1,
  bgcolor: 'background.paper',
  overflow: 'hidden',
} as const;

const FIT_BUTTON_SX = {
  borderLeft: 1,
  borderColor: 'divider',
  borderRadius: 0,
} as const;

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
      variant="text"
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
 * and a fit reset, grouped inside a single bordered cluster. Rendered
 * only when the consumer passes zoom labels.
 */
export function PdfZoomControls({
  labels,
  zoom,
}: {
  labels: ResumePdfZoomLabels;
  zoom: PdfZoom;
}) {
  return (
    <Box sx={CLUSTER_SX}>
      <Stack
        direction="row"
        spacing={0}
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
      </Stack>
      <Button
        size="small"
        variant="text"
        data-agent-id="zoom-fit"
        onClick={zoom.resetFit}
        sx={FIT_BUTTON_SX}
      >
        {labels.fit}
      </Button>
    </Box>
  );
}
