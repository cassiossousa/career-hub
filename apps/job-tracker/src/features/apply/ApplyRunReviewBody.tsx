import { StatusChip } from '@career-hub/ui/components';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplyRunStatusChip } from '../../components/ApplyRunStatusChip/ApplyRunStatusChip';
import { JobDetailLink } from '../../components/EntityLinks/EntityLinks';
import { useTranslation } from '../../i18n/Provider';
import {
  isExtensionBridgeAvailable,
  requestExtensionFill,
} from '../../services/almostApply';
import {
  APPLY_RUNS_QUERY_KEY,
  useApplyFillPlan,
} from '../../services/api/applyRuns';
import { useJob } from '../../services/api/jobs';
import { isGenericFormRun } from '../../services/applyReview';
import type { ApplyRun } from '../../services/types/applyRun';
import type { Job } from '../../services/types/job';
import { ApplyArtifactsCard } from './ApplyArtifactsCard';
import { ApplyFieldGroups } from './ApplyFieldGroups';
import { ApplyReviewCard } from './ApplyReviewCard';
import { ApplyRunActions } from './ApplyRunActions';
import { ApplyRunOutcome } from './ApplyRunOutcome';
import { ApplyTailoringCard } from './ApplyTailoringCard';
import { useApplyRunReview } from './applyRunReviewState';

function JobContextLine({
  job,
  jobId,
}: {
  job: Job | undefined;
  jobId: number;
}) {
  if (job === undefined) return null;
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'baseline', flexWrap: 'wrap' }}
    >
      <Typography
        variant="subtitle1"
        sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
      >
        <JobDetailLink jobId={jobId}>{job.title}</JobDetailLink>
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ overflowWrap: 'anywhere' }}
      >
        {job.company}
      </Typography>
    </Stack>
  );
}

function ReviewHeader({ run, job }: { run: ApplyRun; job: Job | undefined }) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={0.5}>
      <Stack
        direction="row"
        sx={{
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography component="h1" variant="h5">
            {messages.apply.reviewTitle}
          </Typography>
          <ApplyRunStatusChip status={run.status} />
          <StatusChip
            variant="outlined"
            label={messages.apply.providers[run.provider]}
          />
        </Stack>
        <Button component={RouterLink} to={routePaths.apply} size="small">
          {messages.common.back}
        </Button>
      </Stack>
      <JobContextLine job={job} jobId={run.jobId} />
    </Stack>
  );
}

function mutationErrorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

interface ReviewAlert {
  id: string;
  show: boolean;
  severity: 'error' | 'info';
  text: string;
}

type ReviewMutation = ReturnType<typeof useApplyRunReview>['reviewMutation'];
type RedraftMutation = ReturnType<typeof useApplyRunReview>['redraftMutation'];
type ReviewMessages = ReturnType<typeof useTranslation>['messages'];

interface ReviewAlertSource {
  run: ApplyRun;
  review: ReviewMutation;
  redraft: RedraftMutation;
  extensionError: string | null;
  messages: ReviewMessages;
}

function buildReviewAlerts({
  run,
  review,
  redraft,
  extensionError,
  messages,
}: ReviewAlertSource): ReviewAlert[] {
  return [
    {
      id: 'run-error',
      show: run.error !== null,
      severity: 'error',
      text: `${messages.apply.review.runError}: ${run.error ?? ''}`,
    },
    {
      id: 'extension-error',
      show: extensionError !== null,
      severity: 'error',
      text: extensionError ?? '',
    },
    {
      id: 'review-error',
      show: review.isError,
      severity: 'error',
      text: mutationErrorText(review.error, messages.common.error),
    },
    {
      id: 'redraft-error',
      show: redraft.isError,
      severity: 'error',
      text: mutationErrorText(redraft.error, messages.common.error),
    },
    {
      id: 'generic-notice',
      show: isGenericFormRun(run),
      severity: 'info',
      text: messages.apply.review.genericNotice,
    },
  ];
}

function ReviewAlerts({
  run,
  review,
  redraft,
  extensionError,
}: Omit<ReviewAlertSource, 'messages'>) {
  const { messages } = useTranslation();
  return buildReviewAlerts({ run, review, redraft, extensionError, messages })
    .filter((alert) => alert.show)
    .map((alert) => (
      <Alert key={alert.id} severity={alert.severity}>
        {alert.text}
      </Alert>
    ));
}

function ReviewAnswersCard({
  run,
  review,
  flags,
}: {
  run: ApplyRun;
  review: ReturnType<typeof useApplyRunReview>;
  flags: ReturnType<typeof applyRunFlags>;
}) {
  const { messages } = useTranslation();
  return (
    <ApplyReviewCard title={messages.apply.review.answersTitle}>
      <ApplyFieldGroups
        run={run}
        draft={review.draft}
        disabled={!flags.editable || review.pending}
        onChange={(key, value) => {
          review.setDraft((prev) => ({ ...prev, [key]: value }));
        }}
        onRedraftField={flags.editable ? review.redraftField : undefined}
        data-agent-id="apply-answers-card"
      />
    </ApplyReviewCard>
  );
}

function TailoringCardGate({ run }: { run: ApplyRun }) {
  if (run.status !== 'ready_for_review' && run.status !== 'needs_human') {
    return null;
  }
  return (
    <ApplyTailoringCard jobId={run.jobId} applicationId={run.applicationId} />
  );
}

function applyRunFlags(run: ApplyRun) {
  return {
    editable:
      run.status === 'ready_for_review' ||
      (run.status === 'needs_human' && run.formFields.length > 0),
    reviewable: run.status === 'ready_for_review',
    retryable: run.status === 'failed' || run.status === 'needs_human',
  };
}

function ReviewActionBar({
  run,
  flags,
  review,
  manualUrl,
  extensionAvailable,
  pending,
  onFillWithExtension,
}: {
  run: ApplyRun;
  flags: ReturnType<typeof applyRunFlags>;
  review: ReturnType<typeof useApplyRunReview>;
  manualUrl: string | undefined;
  extensionAvailable: boolean;
  pending: boolean;
  onFillWithExtension: () => void;
}) {
  return (
    <ApplyRunActions
      run={run}
      editable={flags.editable}
      reviewable={flags.reviewable}
      retryable={flags.retryable}
      dirty={review.dirty}
      pending={pending}
      manualUrl={manualUrl}
      extensionAvailable={extensionAvailable}
      onSave={review.saveAnswers}
      onApprove={review.approve}
      onFillWithExtension={onFillWithExtension}
      onMarkSubmitted={() => {
        review.sendReview('mark_submitted');
      }}
      onReject={() => {
        review.sendReview('reject');
      }}
      onRetry={() => {
        review.sendReview('retry');
      }}
      onRedraft={review.redraft}
      redraftDisabled={review.dirty}
    />
  );
}

function useExtensionFill(
  run: ApplyRun,
  review: ReturnType<typeof useApplyRunReview>,
) {
  const queryClient = useQueryClient();
  const [available] = useState(isExtensionBridgeAvailable);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fill = () => {
    if (!available) {
      review.sendReview('fill_with_extension');
      return;
    }
    setPending(true);
    setError(null);
    void requestExtensionFill(run.id)
      .then((result) => {
        if (result.ok) {
          void queryClient.invalidateQueries({
            queryKey: APPLY_RUNS_QUERY_KEY,
          });
        } else {
          setError(result.error);
        }
      })
      .finally(() => {
        setPending(false);
      });
  };

  return { available, pending, error, fill };
}

export function ApplyRunReviewBody({ run }: { run: ApplyRun }) {
  const jobQuery = useJob(run.jobId);
  const fillPlanQuery = useApplyFillPlan(run.id);
  const review = useApplyRunReview(run);
  const flags = applyRunFlags(run);
  const artifactNames = Object.keys(run.artifacts);
  const manualUrl = fillPlanQuery.data?.applyUrl ?? jobQuery.data?.url;
  const extension = useExtensionFill(run, review);

  return (
    <Stack spacing={3}>
      <ReviewHeader run={run} job={jobQuery.data} />
      <ReviewActionBar
        run={run}
        flags={flags}
        review={review}
        manualUrl={manualUrl}
        extensionAvailable={extension.available}
        pending={review.pending || extension.pending}
        onFillWithExtension={extension.fill}
      />
      <ReviewAlerts
        run={run}
        review={review.reviewMutation}
        redraft={review.redraftMutation}
        extensionError={extension.error}
      />
      <ReviewAnswersCard run={run} review={review} flags={flags} />
      <ApplyArtifactsCard runId={run.id} artifactNames={artifactNames} />
      <TailoringCardGate run={run} />
      <ApplyRunOutcome run={run} />
    </Stack>
  );
}
