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

interface DecisionButtonsProps {
  run: ApplyRun;
  reviewable: boolean;
  pending: boolean;
  extensionAvailable: boolean;
  callbacks: ActionCallbacks;
}

// Statuses where "Fill with extension" makes sense: the extension claims
// the run directly (backend accepts fill-claim from any fillable status).
export const EXTENSION_FILL_STATUSES = new Set<ApplyRun['status']>([
  'queued',
  'ready_for_review',
  'needs_human',
]);

// Statuses where the review-action fallback still works without the
// extension bridge (fill_with_extension -> awaiting_fill).
const REVIEW_FILL_STATUSES = new Set<ApplyRun['status']>([
  'ready_for_review',
  'needs_human',
]);

function useReviewLabels() {
  const { messages } = useTranslation();
  return messages.apply.review;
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
  extensionAvailable,
  callbacks,
}: DecisionButtonsProps) {
  const r = useReviewLabels();
  const showExtensionFill =
    EXTENSION_FILL_STATUSES.has(run.status) &&
    (extensionAvailable || REVIEW_FILL_STATUSES.has(run.status));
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
      {showExtensionFill && (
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
      data-agent-id={agentId}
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
}: DecisionButtonsProps) {
  const r = useReviewLabels();
  return (
    <>
      {(run.status === 'approved' || run.status === 'filled') && (
        <RunActionButton
          label={r.markSubmitted}
          variant="contained"
          pending={pending}
          onClick={callbacks.onMarkSubmitted}
          data-agent-id="run-action-button-mark-submitted"
        />
      )}
      {(reviewable || run.status === 'needs_human') && (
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
  extensionAvailable,
  callbacks,
}: {
  run: ApplyRun;
  reviewable: boolean;
  retryable: boolean;
  pending: boolean;
  extensionAvailable: boolean;
  callbacks: ActionCallbacks;
}) {
  const r = useReviewLabels();
  return (
    <>
      <RunDecisionButtons
        run={run}
        reviewable={reviewable}
        pending={pending}
        extensionAvailable={extensionAvailable}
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
