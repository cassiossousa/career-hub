import { Button, Stack, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { ApplyRun } from '../../services/types/applyRun';

interface ApplyRunActionsProps {
  run: ApplyRun;
  editable: boolean;
  reviewable: boolean;
  retryable: boolean;
  dirty: boolean;
  pending: boolean;
  manualUrl: string | undefined;
  onSave: () => void;
  onApprove: () => void;
  onMarkSubmitted: () => void;
  onReject: () => void;
  onRetry: () => void;
  onRedraft: () => void;
  onFillWithExtension: () => void;
  redraftDisabled: boolean;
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

interface ActionCallbacks {
  onSave: () => void;
  onApprove: () => void;
  onMarkSubmitted: () => void;
  onReject: () => void;
  onRetry: () => void;
  onRedraft: () => void;
  onFillWithExtension: () => void;
}

function EditableButtons({
  editable,
  dirty,
  pending,
  redraftDisabled,
  onSave,
  onRedraft,
}: {
  editable: boolean;
  dirty: boolean;
  pending: boolean;
  redraftDisabled: boolean;
  onSave: () => void;
  onRedraft: () => void;
}) {
  const { messages } = useTranslation();
  if (!editable) return null;
  return (
    <>
      <Button
        variant="outlined"
        size="small"
        disabled={!dirty || pending}
        onClick={onSave}
      >
        {messages.apply.review.saveAnswers}
      </Button>
      <Button
        variant="outlined"
        size="small"
        disabled={pending || redraftDisabled}
        onClick={onRedraft}
      >
        {messages.apply.review.redraft}
      </Button>
    </>
  );
}

function ReviewDecisionButtons({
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

function RunStatusButtons({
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

function ManualApplyLink({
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

function statusHints(
  run: ApplyRun,
  reviewable: boolean,
  review: ReturnType<typeof useTranslation>['messages']['apply']['review'],
): string[] {
  const hints: Array<[boolean, string]> = [
    [reviewable, review.approveHint],
    [run.status === 'ready_for_review', review.fillWithExtensionHint],
    [run.status === 'awaiting_fill', review.awaitingFillHint],
    [run.status === 'filling', review.fillingHint],
    [run.status === 'filled', review.filledHint],
    [run.status === 'approved', review.approvedHint],
  ];
  return hints.filter(([show]) => show).map(([, text]) => text);
}

function actionCallbacks(props: ApplyRunActionsProps): ActionCallbacks {
  return {
    onSave: props.onSave,
    onApprove: props.onApprove,
    onMarkSubmitted: props.onMarkSubmitted,
    onReject: props.onReject,
    onRetry: props.onRetry,
    onRedraft: props.onRedraft,
    onFillWithExtension: props.onFillWithExtension,
  };
}

function ActionButtonRow(props: ApplyRunActionsProps) {
  const callbacks = actionCallbacks(props);
  return (
    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
      <EditableButtons
        editable={props.editable}
        dirty={props.dirty}
        pending={props.pending}
        redraftDisabled={props.redraftDisabled}
        onSave={props.onSave}
        onRedraft={props.onRedraft}
      />
      <ReviewDecisionButtons
        run={props.run}
        reviewable={props.reviewable}
        pending={props.pending}
        callbacks={callbacks}
      />
      <RunStatusButtons
        run={props.run}
        reviewable={props.reviewable}
        retryable={props.retryable}
        pending={props.pending}
        callbacks={callbacks}
      />
      <ManualApplyLink run={props.run} manualUrl={props.manualUrl} />
    </Stack>
  );
}

export function ApplyRunActions(props: ApplyRunActionsProps) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={1}>
      <ActionButtonRow {...props} />
      {statusHints(props.run, props.reviewable, messages.apply.review).map(
        (text) => (
          <Typography key={text} variant="caption" color="text.secondary">
            {text}
          </Typography>
        ),
      )}
    </Stack>
  );
}
