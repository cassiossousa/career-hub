import type { ReactNode } from 'react';
import {
  RESUME_OUTPUT_MODES,
  type ResumeOutputMode,
  type ResumeOutputModeLabels,
} from './types';
import { useViewerToggleGroup } from './ViewerToggleGroup';

/**
 * Owns the PDF/Print output-mode state shared by both resume render modes.
 * 'pdf' keeps labeled anchors; 'print' shows bare URLs and drops project
 * links. Returns null controls when no labels are provided, so consumers
 * opt in by passing `outputModeLabels`.
 */
export function useResumeOutputMode(
  defaultMode: ResumeOutputMode | undefined,
  labels: ResumeOutputModeLabels | undefined,
): { outputMode: ResumeOutputMode; controls: ReactNode } {
  const { value: outputMode, controls } = useViewerToggleGroup(
    defaultMode ?? 'pdf',
    RESUME_OUTPUT_MODES,
    labels,
    'output-mode',
  );
  return { outputMode, controls };
}
