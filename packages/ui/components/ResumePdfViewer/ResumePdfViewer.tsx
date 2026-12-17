import { Button, Stack, Typography } from '@mui/material';
import { Fragment, type ReactNode, useMemo, useState } from 'react';
import { PagedResume } from './PagedResume';
import { buildResumePdfBlocks } from './ResumePdfBlocks';
import {
  RESUME_PROJECT_LAYOUTS,
  type ResumePdfDocument,
  type ResumePdfViewerLabels,
  type ResumePdfViewerMode,
  type ResumePdfZoomLabels,
  type ResumeProjectLayout,
  type ResumeProjectLayoutLabels,
  type ResumeViewerChromeProps,
} from './types';
import type { ViewerChromeProps } from './ViewerChrome';
import { ViewerChrome } from './ViewerChrome';

function ProjectLayoutControls({
  labels,
  value,
  onChange,
  'data-agent-id': agentId,
}: {
  labels: ResumeProjectLayoutLabels;
  value: ResumeProjectLayout;
  onChange: (layout: ResumeProjectLayout) => void;
  'data-agent-id'?: string | undefined;
}) {
  return (
    <Stack
      direction="row"
      spacing={0.5}
      role="group"
      aria-label={labels.group}
      data-agent-id={agentId}
      sx={{ alignItems: 'center' }}
    >
      {/* Visible caption: the toggle only affects the Projects section. */}
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {labels.group}
      </Typography>
      {RESUME_PROJECT_LAYOUTS.map((layout) => (
        <Button
          key={layout}
          size="small"
          variant={value === layout ? 'contained' : 'outlined'}
          aria-pressed={value === layout}
          data-agent-id={`project-layout-${layout}`}
          onClick={() => {
            onChange(layout);
          }}
        >
          {labels[layout]}
        </Button>
      ))}
    </Stack>
  );
}

/**
 * Owns the projects single/columns layout state shared by both resume
 * render modes. Returns the active layout for `buildResumePdfBlocks` plus
 * the switcher controls (null when no labels are provided, so consumers
 * opt in by passing `projectLayoutLabels`).
 */
function useProjectLayout(
  defaultLayout: ResumeProjectLayout | undefined,
  labels: ResumeProjectLayoutLabels | undefined,
): { layout: ResumeProjectLayout; controls: ReactNode } {
  const [layout, setLayout] = useState<ResumeProjectLayout>(
    defaultLayout ?? 'single',
  );
  const controls = labels ? (
    <ProjectLayoutControls
      labels={labels}
      value={layout}
      onChange={setLayout}
      data-agent-id="project-layout-controls"
    />
  ) : null;
  return { layout, controls };
}

export interface ResumePdfViewerProps extends ResumeViewerChromeProps {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  /**
   * 'one-page' renders a single continuous print-styled page;
   * 'multi-page' renders measured fixed A4 pages. Defaults to 'one-page'.
   */
  mode?: ResumePdfViewerMode | undefined;
  /** Extra styles merged into the one-page paper chrome (ignored when paged). */
  pageSx?: ViewerChromeProps['pageSx'];
}

function ContinuousResume({
  document,
  labels,
  projectLayout,
  controls,
  printLabel,
  pageSx,
  zoomLabels,
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  projectLayout: ResumeProjectLayout;
  controls: ReactNode;
  printLabel?: string | undefined;
  pageSx?: ViewerChromeProps['pageSx'];
  zoomLabels?: ResumePdfZoomLabels | undefined;
}) {
  const blocks = useMemo(
    () => buildResumePdfBlocks(document, labels, { projectLayout }),
    [document, labels, projectLayout],
  );
  return (
    <ViewerChrome
      printLabel={printLabel}
      pageSx={pageSx}
      controls={controls}
      zoomLabels={zoomLabels}
    >
      {blocks.blocks.map((block) => (
        <Fragment key={block.key}>{block.node}</Fragment>
      ))}
    </ViewerChrome>
  );
}

function PagedResumeViewer({
  document,
  labels,
  projectLayout,
  controls,
  printLabel,
  zoomLabels,
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  projectLayout: ResumeProjectLayout;
  controls: ReactNode;
  printLabel?: string | undefined;
  zoomLabels?: ResumePdfZoomLabels | undefined;
}) {
  return (
    <ViewerChrome
      printLabel={printLabel}
      controls={controls}
      zoomLabels={zoomLabels}
      pagedContent={
        <PagedResume
          document={document}
          labels={labels}
          projectLayout={projectLayout}
        />
      }
    />
  );
}

/**
 * Renders a presentation-ready resume document. Purely presentational:
 * callers map their domain document into `ResumePdfDocument` first.
 * `mode="one-page"` produces one continuous page; `mode="multi-page"`
 * produces measured fixed A4 pages. Both modes share the projects
 * single/columns layout switcher.
 */
export function ResumePdfViewer({
  document,
  labels,
  printLabel,
  pageSx,
  mode = 'one-page',
  defaultProjectLayout,
  projectLayoutLabels,
  zoomLabels,
}: ResumePdfViewerProps) {
  const { layout: projectLayout, controls } = useProjectLayout(
    defaultProjectLayout,
    projectLayoutLabels,
  );
  const shared = {
    document,
    labels,
    projectLayout,
    controls,
    printLabel,
    zoomLabels,
  };
  return mode === 'multi-page' ? (
    <PagedResumeViewer {...shared} />
  ) : (
    <ContinuousResume {...shared} pageSx={pageSx} />
  );
}
