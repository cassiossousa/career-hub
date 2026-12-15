import {
  Box,
  Button,
  GlobalStyles,
  Paper,
  Stack,
  type Theme,
} from '@mui/material';
import type { SystemStyleObject } from '@mui/system';
import type { ReactNode } from 'react';
import {
  RESUME_PRINT_CLASS,
  resumePrintGlobalStyles,
  resumePrintPageSx,
} from './printPage';

export interface PdfViewerProps {
  /** When set, renders a print/PDF button above the page. */
  printLabel?: string | undefined;
  /** Extra controls rendered next to the print button (hidden when printing). */
  controls?: ReactNode;
  /**
   * Single-page content rendered inside the A4-styled paper, spaced like
   * the resume document sections.
   */
  children?: ReactNode;
  /**
   * Paged rendering: when provided, replaces the single-page paper. The
   * tree is stacked as fixed pages inside the print target (e.g. the
   * output of `PagedResume`).
   */
  pagedContent?: ReactNode;
  /** Extra styles merged into the single-page paper (e.g. max-width, centering). */
  pageSx?: SystemStyleObject<Theme> | undefined;
}

/**
 * Generic print-ready document viewer: owns the print button, the print
 * global styles, and the single-page paper chrome. Printing uses the
 * browser's native `window.print()` - `resumePrintGlobalStyles` hides
 * everything that is not the `.resume-print-page` subtree under
 * `@media print`, so only the document reaches the page. Domain viewers
 * (e.g. `ResumePdfViewer`) supply the content.
 */
function ViewerControls({
  printLabel,
  controls,
}: {
  printLabel?: string | undefined;
  controls?: ReactNode;
}) {
  if (!printLabel && !controls) return null;
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ mb: 1, justifyContent: 'flex-start', alignItems: 'center' }}
    >
      {printLabel ? (
        <Button
          variant="outlined"
          size="small"
          onClick={() => {
            window.print();
          }}
          data-agent-id="button"
        >
          {printLabel}
        </Button>
      ) : null}
      {controls}
    </Stack>
  );
}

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
}: {
  children?: ReactNode;
  pageSx?: SystemStyleObject<Theme> | undefined;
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
          p: { xs: 2.5, sm: 4 },
        },
        resumePrintPageSx,
        ...(pageSx ? [pageSx] : []),
      ]}
    >
      <Stack spacing={3}>{children}</Stack>
    </Paper>
  );
}

export function PdfViewer({
  printLabel,
  controls,
  children,
  pagedContent,
  pageSx,
}: PdfViewerProps) {
  return (
    <>
      <GlobalStyles styles={resumePrintGlobalStyles} />
      <ViewerControls printLabel={printLabel} controls={controls} />
      {pagedContent ? (
        <PagedContent>{pagedContent}</PagedContent>
      ) : (
        <SinglePage pageSx={pageSx}>{children}</SinglePage>
      )}
    </>
  );
}
