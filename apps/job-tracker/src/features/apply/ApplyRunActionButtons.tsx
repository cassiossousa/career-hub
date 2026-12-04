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

function canMarkSubmitted(run: ApplyRun): boolean {
  return run.status === 'approved' || run.status === 'filled';
}

function canReject(run: ApplyRun, reviewable: boolean): boolean {
  return reviewable || run.status === 'needs_human';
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
        data-agent-id="button-save-answers"
      >
        {messages.apply.review.saveAnswers}
      </Button>
      <Button
        variant="outlined"
        size="small"
        disabled={pending || redraftDisabled}
        onClick={callbacks.onRedraft}
        data-agent-id="button-redraft"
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
          data-agent-id="button-approve"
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
          data-agent-id="button-fill-with-extension"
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
  'data-agent-id': agentId,
}: {
  label: string;
  onClick: () => void;
  pending: boolean;
  color?: 'error';
  variant?: 'contained' | 'outlined';
  'data-agent-id'?: string | undefined;
}) {
  return (
    <Button
      variant={variant}
      color={color}
      size="small"
      disabled={pending}
      onClick={onClick}
      data-agent-id={agentId ?? 'button'}
    >
      {label}
    </Button>
  );
}

function RunDecisionButtons({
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
      {canMarkSubmitted(run) && (
        <RunActionButton
          label={r.markSubmitted}
          variant="contained"
          pending={pending}
          onClick={callbacks.onMarkSubmitted}
          data-agent-id="run-action-button-mark-submitted"
        />
      )}
      {canReject(run, reviewable) && (
        <RunActionButton
          label={r.reject}
          color="error"
          pending={pending}
          onClick={callbacks.onReject}
          data-agent-id="run-action-button-reject"
        />
      )}
    </>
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
      <RunDecisionButtons
        run={run}
        reviewable={reviewable}
        pending={pending}
        callbacks={callbacks}
      />
      {retryable && (
        <RunActionButton
          label={r.retry}
          pending={pending}
          onClick={callbacks.onRetry}
          data-agent-id="run-action-button-retry"
        />
      )}
    </>
  );
}
