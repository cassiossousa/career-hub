import {
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Fragment, type ReactNode, useMemo, useState } from 'react';
import { PagedResume } from './PagedResume';
import { usePageMargins } from './pageMargins';
import { buildResumePdfBlocks } from './ResumePdfBlocks';
import {
  RESUME_PROJECT_LAYOUTS,
  type ResumePdfDocument,
  type ResumePdfMarginLabels,
  type ResumePdfViewerLabels,
  type ResumePdfViewerMode,
  type ResumePdfZoomLabels,
  type ResumeProjectLayout,
  type ResumeProjectLayoutLabels,
  type ResumeViewerChromeProps,
} from './types';
import type { ViewerChromeProps } from './ViewerChrome';
import { ViewerChrome } from './ViewerChrome';

function LayoutToggleGroup({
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
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      data-agent-id={agentId}
      onChange={(_event, next: ResumeProjectLayout | null) => {
        if (next !== null) onChange(next);
      }}
    >
      {RESUME_PROJECT_LAYOUTS.map((layout) => (
        <ToggleButton
          key={layout}
          value={layout}
          data-agent-id={`project-layout-${layout}`}
        >
          {labels[layout]}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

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
      <LayoutToggleGroup
        labels={labels}
        value={value}
        onChange={onChange}
        data-agent-id="project-layout-toggle"
      />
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

interface MarginChromeProps {
  margins: ReturnType<typeof usePageMargins>['margins'];
  onMarginsChange: ReturnType<typeof usePageMargins>['setMargin'];
  onResetMargins: () => void;
  marginLabels?: ResumePdfMarginLabels | undefined;
}

function ContinuousResume({
  document,
  labels,
  projectLayout,
  controls,
  printLabel,
  pageSx,
  zoomLabels,
  marginChrome,
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  projectLayout: ResumeProjectLayout;
  controls: ReactNode;
  printLabel?: string | undefined;
  pageSx?: ViewerChromeProps['pageSx'];
  zoomLabels?: ResumePdfZoomLabels | undefined;
  marginChrome: MarginChromeProps;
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
      margins={marginChrome.margins}
      onMarginsChange={marginChrome.onMarginsChange}
      onResetMargins={marginChrome.onResetMargins}
      marginLabels={marginChrome.marginLabels}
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
  marginChrome,
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  projectLayout: ResumeProjectLayout;
  controls: ReactNode;
  printLabel?: string | undefined;
  zoomLabels?: ResumePdfZoomLabels | undefined;
  marginChrome: MarginChromeProps;
}) {
  return (
    <ViewerChrome
      printLabel={printLabel}
      controls={controls}
      zoomLabels={zoomLabels}
      margins={marginChrome.margins}
      onMarginsChange={marginChrome.onMarginsChange}
      onResetMargins={marginChrome.onResetMargins}
      marginLabels={marginChrome.marginLabels}
      pagedContent={
        <PagedResume
          document={document}
          labels={labels}
          projectLayout={projectLayout}
          margins={marginChrome.margins}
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
  marginLabels,
}: ResumePdfViewerProps) {
  const { layout: projectLayout, controls } = useProjectLayout(
    defaultProjectLayout,
    projectLayoutLabels,
  );
  const marginState = usePageMargins(mode);
  const marginChrome: MarginChromeProps = {
    margins: marginState.margins,
    onMarginsChange: marginState.setMargin,
    onResetMargins: marginState.resetMargins,
    marginLabels,
  };
  const shared = {
    document,
    labels,
    projectLayout,
    controls,
    printLabel,
    zoomLabels,
    marginChrome,
  };
  return mode === 'multi-page' ? (
    <PagedResumeViewer {...shared} />
  ) : (
    <ContinuousResume {...shared} pageSx={pageSx} />
  );
}
