import { Button } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { ApplyRun } from '../../services/types/applyRun';

export interface ActionCallbacks {
  onSave: () => void;
  onApprove: () => void;
  onMarkSubmitted: () => void;
  onReject: () => void;
  onRetry: () => void;
  onRedraft: () => void;
  onFillWithExtension: () => void;
}

const MANUAL_LINK_STATUSES = new Set<ApplyRun['status']>([
  'ready_for_review',
  'needs_human',
  'approved',
  'awaiting_fill',
  'filling',
  'filled',
]);

const FILL_STATUSES = new Set<ApplyRun['status']>([
  'awaiting_fill',
  'filling',
  'filled',
]);

function canMarkSubmitted(run: ApplyRun): boolean {
  return run.status === 'approved' || run.status === 'filled';
}

function canReject(run: ApplyRun, reviewable: boolean): boolean {
  return reviewable || run.status === 'needs_human';
}

function showsManualLink(run: ApplyRun, manualUrl: string | undefined) {
  return MANUAL_LINK_STATUSES.has(run.status) && manualUrl !== undefined;
}

export function EditableButtons({
  editable,
  dirty,
  pending,
  redraftDisabled,
  callbacks,
}: {
  editable: boolean;
  dirty: boolean;
  pending: boolean;
  redraftDisabled: boolean;
  callbacks: ActionCallbacks;
}) {
  const { messages } = useTranslation();
  if (!editable) return null;
  return (
    <>
      <Button
        variant="outlined"
        size="small"
        disabled={!dirty || pending}
        onClick={callbacks.onSave}
      >
        {messages.apply.review.saveAnswers}
      </Button>
      <Button
        variant="outlined"
        size="small"
        disabled={pending || redraftDisabled}
        onClick={callbacks.onRedraft}
      >
        {messages.apply.review.redraft}
      </Button>
    </>
  );
}

export function ReviewDecisionButtons({
  run,
  reviewable,
  pending,
  callbacks,
}: {
  run: ApplyRun;
  reviewable: boolean;
  pending: boolean;
  callbacks: ActionCallbacks;
}) {
  const { messages } = useTranslation();
  const r = messages.apply.review;
  return (
    <>
      {reviewable && (
        <Button
          variant="contained"
          size="small"
          disabled={pending}
          onClick={callbacks.onApprove}
        >
          {r.approve}
        </Button>
      )}
      {run.status === 'ready_for_review' && (
        <Button
          variant="outlined"
          size="small"
          disabled={pending}
          onClick={callbacks.onFillWithExtension}
        >
          {r.fillWithExtension}
        </Button>
      )}
    </>
  );
}

function RunActionButton({
  label,
  onClick,
  pending,
  color,
  variant = 'outlined',
}: {
  label: string;
  onClick: () => void;
  pending: boolean;
  color?: 'error';
  variant?: 'contained' | 'outlined';
}) {
  return (
    <Button
      variant={variant}
      color={color}
      size="small"
      disabled={pending}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

export function RunStatusButtons({
  run,
  reviewable,
  retryable,
  pending,
  callbacks,
}: {
  run: ApplyRun;
  reviewable: boolean;
  retryable: boolean;
  pending: boolean;
  callbacks: ActionCallbacks;
}) {
  const { messages } = useTranslation();
  const r = messages.apply.review;
  return (
    <>
      {canMarkSubmitted(run) && (
        <RunActionButton
          label={r.markSubmitted}
          variant="contained"
          pending={pending}
          onClick={callbacks.onMarkSubmitted}
        />
      )}
      {canReject(run, reviewable) && (
        <RunActionButton
          label={r.reject}
          color="error"
          pending={pending}
          onClick={callbacks.onReject}
        />
      )}
      {retryable && (
        <RunActionButton
          label={r.retry}
          pending={pending}
          onClick={callbacks.onRetry}
        />
      )}
    </>
  );
}

export function ManualApplyLink({
  run,
  manualUrl,
}: {
  run: ApplyRun;
  manualUrl: string | undefined;
}) {
  const { messages } = useTranslation();
  if (!showsManualLink(run, manualUrl) || manualUrl === undefined) {
    return null;
  }
  const r = messages.apply.review;
  return (
    <Button
      variant="outlined"
      size="small"
      href={manualUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {FILL_STATUSES.has(run.status) ? r.openApplication : r.fillManually}
    </Button>
  );
}
