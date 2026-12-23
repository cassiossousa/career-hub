import { Box, Paper, Stack, type Theme } from '@mui/material';
import type { SystemStyleObject } from '@mui/system';
import type { ReactNode } from 'react';
import { RESUME_PRINT_CLASS, resumePrintPageSx } from '../printPage';
import type { PageMargins } from './pageMargins';

function PagedContent({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        '@media print': { gap: 0 },
      }}
    >
      {children}
    </Box>
  );
}

function SinglePage({
  children,
  pageSx,
  margins,
}: {
  children?: ReactNode;
  pageSx?: SystemStyleObject<Theme> | undefined;
  margins?: PageMargins | undefined;
}) {
  return (
    <Paper
      className={RESUME_PRINT_CLASS}
      component="article"
      variant="outlined"
      square
      elevation={0}
      // Array form: MUI merges items per-property, so a consumer
      // `pageSx['@media print']` block can no longer clobber the
      // print chrome resets in `resumePrintPageSx` (a plain spread
      // would replace the whole '@media print' key).
      sx={[
        {
          width: '100%',
          // Adjustable lateral margins become real padding, so the
          // printed page keeps exactly what the ruler shows. Vertical
          // padding stays responsive.
          ...(margins
            ? {
                pt: { xs: 2.5, sm: 4 },
                pb: { xs: 2.5, sm: 4 },
                pl: `${margins.leftMm}mm`,
                pr: `${margins.rightMm}mm`,
              }
            : { p: { xs: 2.5, sm: 4 } }),
        },
        resumePrintPageSx,
        ...(pageSx ? [pageSx] : []),
      ]}
    >
      <Stack spacing={3}>{children}</Stack>
    </Paper>
  );
}

function ZoomSurface({
  scale,
  paged,
  ruler,
  sideRuler,
  children,
}: {
  scale: number;
  paged: boolean;
  ruler?: ReactNode;
  sideRuler?: ReactNode;
  children: ReactNode;
}) {
  const sx: SystemStyleObject<Theme> = {
    zoom: scale,
    '@media print': { zoom: 1 },
    // With a side ruler the surface grows to fit ruler + page; the page
    // column keeps its fixed 210mm width inside.
    ...(paged
      ? sideRuler
        ? { width: 'max-content', mx: 'auto' }
        : { width: '210mm', mx: 'auto' }
      : {}),
  };
  return (
    <Box data-pdf-pages={paged || undefined} data-pdf-scale={scale} sx={sx}>
      {sideRuler ? (
        <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
          {sideRuler}
          <Box sx={{ minWidth: 0 }}>
            {ruler}
            {children}
          </Box>
        </Box>
      ) : (
        <>
          {ruler}
          {children}
        </>
      )}
    </Box>
  );
}

export interface PageSurfaceProps {
  paged: boolean;
  scale: number;
  pageSx?: SystemStyleObject<Theme> | undefined;
  margins?: PageMargins | undefined;
  ruler?: ReactNode;
  sideRuler?: ReactNode;
  children?: ReactNode;
  pagedContent?: ReactNode;
}

/**
 * The zoomed page area inside the scroll box: the margin ruler (when
 * enabled) sits above either the fixed-width paged stack or the fluid
 * single-page paper.
 */
export function PageSurface({
  paged,
  scale,
  pageSx,
  margins,
  ruler,
  sideRuler,
  children,
  pagedContent,
}: PageSurfaceProps) {
  return (
    <ZoomSurface
      scale={scale}
      paged={paged}
      ruler={ruler}
      sideRuler={sideRuler}
    >
      {paged ? (
        <PagedContent>{pagedContent}</PagedContent>
      ) : (
        <SinglePage pageSx={pageSx} margins={margins}>
          {children}
        </SinglePage>
      )}
    </ZoomSurface>
  );
}
