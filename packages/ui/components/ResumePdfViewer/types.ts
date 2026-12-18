import type { z } from 'zod';
import type { resumePdfDocumentSchema } from '../../pdf/schema';

// The zod schema in `pdf/schema.ts` is the single source of truth for the
// preview document contract; these aliases keep the component-facing names.
export type ResumePdfDocument = z.infer<typeof resumePdfDocumentSchema>;
export type ResumePdfBasics = ResumePdfDocument['basics'];
export type ResumePdfExperienceEntry = NonNullable<
  ResumePdfDocument['experience']
>[number];
export type ResumePdfProjectEntry = NonNullable<
  ResumePdfDocument['projects']
>[number];
export type ResumePdfSkillGroup = NonNullable<
  ResumePdfDocument['skillGroups']
>[number];
export type ResumePdfEducationEntry = NonNullable<
  ResumePdfDocument['education']
>[number];
export type ResumePdfCertificationEntry = NonNullable<
  ResumePdfDocument['certifications']
>[number];
export type ResumePdfLanguageEntry = NonNullable<
  ResumePdfDocument['languages']
>[number];

export type ResumePdfViewerMode = 'one-page' | 'multi-page';
export type ResumePdfBlockKind = 'block' | 'section';

export const RESUME_PROJECT_LAYOUTS = ['single', 'columns'] as const;
export type ResumeProjectLayout = (typeof RESUME_PROJECT_LAYOUTS)[number];

export interface ResumeProjectLayoutLabels {
  /** Accessible name for the layout switcher group. */
  group: string;
  single: string;
  columns: string;
}

export interface ResumePdfZoomLabels {
  /** Accessible name for the zoom controls group. */
  group: string;
  zoomIn: string;
  zoomOut: string;
  /** Label for the control that returns to auto-fit. */
  fit: string;
}

export interface ResumePdfMarginLabels {
  /** Accessible name for the margin ruler/controls group. */
  group: string;
  /** Accessible name for the left-margin marker. */
  leftMargin: string;
  /** Accessible name for the right-margin marker. */
  rightMargin: string;
  /** Accessible name for the top-margin marker (paged mode only). */
  topMargin: string;
  /** Accessible name for the bottom-margin marker (paged mode only). */
  bottomMargin: string;
  /** Accessible name for the vertical ruler group (paged mode only). */
  verticalGroup: string;
  /** Label for the control that restores default margins. */
  reset: string;
  /** Accessible name for the viewer overflow menu trigger. */
  menu: string;
}

export const RESUME_OUTPUT_MODES = ['pdf', 'print'] as const;
export type ResumeOutputMode = (typeof RESUME_OUTPUT_MODES)[number];

export interface ResumeOutputModeLabels {
  /** Accessible name for the output-mode toggle group. */
  group: string;
  pdf: string;
  print: string;
}

/** Chrome props shared by the continuous and paged resume viewers. */
export interface ResumeViewerChromeProps {
  /** When set, renders a print/PDF button above the page. */
  printLabel?: string | undefined;
  /** Initial projects layout; the switcher appears when labels are given. */
  defaultProjectLayout?: ResumeProjectLayout | undefined;
  /** When set, renders the single/columns projects layout switcher. */
  projectLayoutLabels?: ResumeProjectLayoutLabels | undefined;
  /** When set, renders the PDF/Print output-mode toggle. */
  outputModeLabels?: ResumeOutputModeLabels | undefined;
  /** Initial output mode; defaults to 'pdf' (anchored links). */
  defaultOutputMode?: ResumeOutputMode | undefined;
  /** When set, renders PDF-reader zoom controls (fit/in/out + %). */
  zoomLabels?: ResumePdfZoomLabels | undefined;
  /** When set, renders the Word-style margin ruler + reset control. */
  marginLabels?: ResumePdfMarginLabels | undefined;
}

export interface ResumePdfViewerLabels {
  summary: string;
  experience: string;
  projects: string;
  skillGroups: string;
  education: string;
  certifications: string;
  languages: string;
  repository: string;
  demo: string;
}
