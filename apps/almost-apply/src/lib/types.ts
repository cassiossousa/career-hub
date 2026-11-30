/** Wire types mirroring job-tracker-api's apply-run contract (camelCase). */

export type ApplyRunStatus =
  | 'queued'
  | 'inspecting'
  | 'ready_for_review'
  | 'approved'
  | 'awaiting_fill'
  | 'filling'
  | 'filled'
  | 'submitted'
  | 'failed'
  | 'skipped'
  | 'needs_human';

interface ApplyFormField {
  key: string;
  label: string;
  kind:
    | 'text'
    | 'textarea'
    | 'select'
    | 'multiselect'
    | 'file'
    | 'boolean'
    | 'date'
    | 'unknown';
  required: boolean;
  options: string[];
  section: string | null;
}

interface ProposedAnswer {
  value: string;
  source: string;
  confidence: number;
}

export interface ApplyRun {
  id: number;
  applicationId: number;
  jobId: number;
  status: ApplyRunStatus;
  provider: string;
  attempt: number;
  formFields: ApplyFormField[];
  proposedAnswers: Record<string, ProposedAnswer>;
  result: Record<string, unknown> | null;
  artifacts: Record<string, unknown>;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
}

export interface ApplyFillPlan {
  run: ApplyRun;
  applyUrl: string;
  slots: Record<string, string>;
}

export interface FillFieldReport {
  key: string;
  label: string;
  reason?: string;
}

export interface FillReportPayload {
  filled: FillFieldReport[];
  missed: FillFieldReport[];
  done: boolean;
  blocker?: string;
  pageCount: number;
  currentUrl?: string;
}
