import { Button, Stack, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { applyAgentRunUrl } from '../../services/applyAgent';
import type { ApplyRun } from '../../services/types/applyRun';
import {
  type ActionCallbacks,
  EditableButtons,
  ReviewDecisionButtons,
  RunStatusButtons,
} from './ApplyRunActionButtons';

// Statuses where the copy-paste/manual-fill workflow is the intended path;
// every other status just opens the application or posting.
const MANUAL_FILL_STATUSES = new Set<ApplyRun['status']>([
  'ready_for_review',
  'needs_human',
]);

// Statuses where the local apply-agent can take over the fill: it claims
// the run through the same fill-claim contract as the extension.
const AGENT_FILL_STATUSES = new Set<ApplyRun['status']>([
  'ready_for_review',
  'needs_human',
  'awaiting_fill',
]);

function ApplyAgentLink({ run }: { run: ApplyRun }) {
  const { messages } = useTranslation();
  if (!AGENT_FILL_STATUSES.has(run.status)) {
    return null;
  }
  return (
    <Button
      variant="outlined"
      size="small"
      href={applyAgentRunUrl(run.id)}
      target="_blank"
      rel="noopener noreferrer"
      data-agent-id="button-apply-agent"
    >
      {messages.apply.review.applyAgent}
    </Button>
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
  if (manualUrl === undefined) {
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
      {MANUAL_FILL_STATUSES.has(run.status)
        ? r.fillManually
        : r.openApplication}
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
  extensionAvailable: boolean;
}

function ActionButtonRow(props: ApplyRunActionsProps) {
  const callbacks: ActionCallbacks = {
    onSave: props.onSave,
    onApprove: props.onApprove,
    onMarkSubmitted: props.onMarkSubmitted,
    onReject: props.onReject,
    onRetry: props.onRetry,
    onRedraft: props.onRedraft,
    onFillWithExtension: props.onFillWithExtension,
  };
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
        extensionAvailable={props.extensionAvailable}
        callbacks={callbacks}
      />
      <RunStatusButtons
        run={props.run}
        reviewable={props.reviewable}
        retryable={props.retryable}
        pending={props.pending}
        extensionAvailable={props.extensionAvailable}
        callbacks={callbacks}
      />
      <ManualApplyLink run={props.run} manualUrl={props.manualUrl} />
      <ApplyAgentLink run={props.run} />
    </Stack>
  );
}

export function ApplyRunActions(props: ApplyRunActionsProps) {
  const { messages } = useTranslation();
  const review = messages.apply.review;
  const hints: Array<[boolean, string]> = [
    [props.reviewable, review.approveHint],
    [
      props.run.status === 'ready_for_review' ||
        props.run.status === 'needs_human',
      review.fillWithExtensionHint,
    ],
    [
      props.run.status === 'queued' && props.extensionAvailable,
      review.fillWithExtensionHint,
    ],
    [
      props.run.status === 'queued' && !props.extensionAvailable,
      review.extensionInstallHint,
    ],
    [props.run.status === 'awaiting_fill', review.awaitingFillHint],
    [AGENT_FILL_STATUSES.has(props.run.status), review.applyAgentHint],
    [props.run.status === 'filling', review.fillingHint],
    [props.run.status === 'filled', review.filledHint],
    [props.run.status === 'approved', review.approvedHint],
  ];
  return (
    <Stack spacing={1}>
      <ActionButtonRow {...props} />
      {hints
        .filter(([show]) => show)
        .map(([, text]) => (
          <Typography key={text} variant="caption" color="text.secondary">
            {text}
          </Typography>
        ))}
    </Stack>
  );
}
