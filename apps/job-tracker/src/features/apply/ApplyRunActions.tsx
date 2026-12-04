import { Button, Stack, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { ApplyRun } from '../../services/types/applyRun';
import {
  type ActionCallbacks,
  EditableButtons,
  ReviewDecisionButtons,
  RunStatusButtons,
} from './ApplyRunActionButtons';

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

function showsManualLink(run: ApplyRun, manualUrl: string | undefined) {
  return MANUAL_LINK_STATUSES.has(run.status) && manualUrl !== undefined;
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

interface ApplyRunActionsProps extends ActionCallbacks {
  run: ApplyRun;
  editable: boolean;
  reviewable: boolean;
  retryable: boolean;
  dirty: boolean;
  pending: boolean;
  manualUrl: string | undefined;
  redraftDisabled: boolean;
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
        callbacks={callbacks}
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
