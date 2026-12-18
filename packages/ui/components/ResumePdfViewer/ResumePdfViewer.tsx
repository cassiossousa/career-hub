import { Fragment, type ReactNode, useMemo } from 'react';
import { PagedResume } from './PagedResume';
import { usePageMargins } from './pageMargins';
import { useResumeOutputMode } from './ResumeOutputModeControls';
import { buildResumePdfBlocks } from './ResumePdfBlocks';
import {
  RESUME_PROJECT_LAYOUTS,
  type ResumeOutputMode,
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
import { useViewerToggleGroup } from './ViewerToggleGroup';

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
  const { value: layout, controls } = useViewerToggleGroup(
    defaultLayout ?? 'single',
    RESUME_PROJECT_LAYOUTS,
    labels,
    'project-layout',
  );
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
  outputMode,
  controls,
  printLabel,
  pageSx,
  zoomLabels,
  marginChrome,
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  projectLayout: ResumeProjectLayout;
  outputMode: ResumeOutputMode;
  controls: ReactNode;
  printLabel?: string | undefined;
  pageSx?: ViewerChromeProps['pageSx'];
  zoomLabels?: ResumePdfZoomLabels | undefined;
  marginChrome: MarginChromeProps;
}) {
  const blocks = useMemo(
    () => buildResumePdfBlocks(document, labels, { projectLayout, outputMode }),
    [document, labels, projectLayout, outputMode],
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
  outputMode,
  controls,
  printLabel,
  zoomLabels,
  marginChrome,
}: {
  document: ResumePdfDocument;
  labels: ResumePdfViewerLabels;
  projectLayout: ResumeProjectLayout;
  outputMode: ResumeOutputMode;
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
          outputMode={outputMode}
          margins={marginChrome.margins}
        />
      }
    />
  );
}

// A fragment is truthy even when both slots are null, so only wrap when
// at least one control group opted in - otherwise the toolbar would
// render an empty row.
function mergeViewerControls(
  outputControls: ReactNode,
  projectControls: ReactNode,
): ReactNode {
  if (!outputControls && !projectControls) return null;
  return (
    <>
      {outputControls}
      {projectControls}
    </>
  );
}

/**
 * Renders a presentation-ready resume document. Purely presentational:
 * callers map their domain document into `ResumePdfDocument` first.
 * `mode="one-page"` produces one continuous page; `mode="multi-page"`
 * produces measured fixed A4 pages. Both modes share the projects
 * single/columns layout switcher and the PDF/Print output-mode toggle.
 */
export function ResumePdfViewer({
  document,
  labels,
  printLabel,
  pageSx,
  mode = 'one-page',
  defaultProjectLayout,
  projectLayoutLabels,
  outputModeLabels,
  defaultOutputMode,
  zoomLabels,
  marginLabels,
}: ResumePdfViewerProps) {
  const { layout: projectLayout, controls: projectControls } = useProjectLayout(
    defaultProjectLayout,
    projectLayoutLabels,
  );
  const { outputMode, controls: outputControls } = useResumeOutputMode(
    defaultOutputMode,
    outputModeLabels,
  );
  const controls = mergeViewerControls(outputControls, projectControls);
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
    outputMode,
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
