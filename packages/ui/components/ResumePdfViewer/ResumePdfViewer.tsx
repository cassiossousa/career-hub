import { Button, Stack, Typography } from '@mui/material';
import { Fragment, type ReactNode, useMemo, useState } from 'react';
import { PdfViewer, type PdfViewerProps } from '../PdfViewer';
import { PagedResume } from './PagedResume';
import { buildResumePdfBlocks } from './ResumePdfBlocks';
import {
  RESUME_PROJECT_LAYOUTS,
  type ResumePdfDocument,
  type ResumePdfViewerLabels,
  type ResumeProjectLayout,
  type ResumeProjectLayoutLabels,
  type ResumeViewerChromeProps,
} from './types';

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
 * viewers. Returns the active layout for `buildResumePdfBlocks` plus the
 * switcher controls (null when no labels are provided, so consumers opt in
 * by passing `projectLayoutLabels`).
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
  /** Extra styles merged into the paper chrome. */
  pageSx?: PdfViewerProps['pageSx'];
}

/**
 * Renders a presentation-ready resume document as one continuous
 * print-styled page. Purely presentational: callers map their domain
 * document into `ResumePdfDocument` first. For measured fixed-A4 pages use
 * `PagedResumePdfViewer`.
 */
export function ResumePdfViewer({
  document,
  labels,
  printLabel,
  pageSx,
  defaultProjectLayout,
  projectLayoutLabels,
}: ResumePdfViewerProps) {
  const { layout: projectLayout, controls } = useProjectLayout(
    defaultProjectLayout,
    projectLayoutLabels,
  );
  const blocks = useMemo(
    () => buildResumePdfBlocks(document, labels, { projectLayout }),
    [document, labels, projectLayout],
  );
  return (
    <PdfViewer printLabel={printLabel} pageSx={pageSx} controls={controls}>
      {blocks.blocks.map((block) => (
        <Fragment key={block.key}>{block.node}</Fragment>
      ))}
    </PdfViewer>
  );
}

export interface PagedResumePdfViewerProps extends ResumeViewerChromeProps {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
}

/** Renders the resume as measured fixed A4 pages. */
export function PagedResumePdfViewer({
  document,
  labels,
  printLabel,
  defaultProjectLayout,
  projectLayoutLabels,
}: PagedResumePdfViewerProps) {
  const { layout: projectLayout, controls } = useProjectLayout(
    defaultProjectLayout,
    projectLayoutLabels,
  );
  return (
    <PdfViewer
      printLabel={printLabel}
      controls={controls}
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
