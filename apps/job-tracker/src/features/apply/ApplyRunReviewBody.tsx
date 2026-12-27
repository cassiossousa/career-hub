import { StatusChip } from '@career-hub/ui/components';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplyRunStatusChip } from '../../components/ApplyRunStatusChip/ApplyRunStatusChip';
import { JobDetailLink } from '../applications/EntityLinks';
import { useTranslation } from '../../i18n/Provider';
import {
  APPLY_RUNS_QUERY_KEY,
  useApplyFillPlan,
} from '../../services/api/applyRuns';
import {
  isExtensionBridgeAvailable,
  requestExtensionFill,
} from '../../services/almostApply';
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
    <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
      <Typography variant="subtitle1">
        <JobDetailLink jobId={jobId}>{job.title}</JobDetailLink>
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {job.company}
      </Typography>
    </Stack>
  );
}

function ReviewHeader({
  run,
  job,
}: {
  run: ApplyRun;
  job: Job | undefined;
}) {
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

function ReviewAlerts({
  run,
  review,
  redraft,
  extensionError,
}: {
  run: ApplyRun;
  review: ReturnType<typeof useApplyRunReview>['reviewMutation'];
  redraft: ReturnType<typeof useApplyRunReview>['redraftMutation'];
  extensionError: string | null;
}) {
  const { messages } = useTranslation();
  const alerts: ReviewAlert[] = [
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
  return alerts
    .filter((alert) => alert.show)
    .map((alert) => (
      <Alert key={alert.id} severity={alert.severity}>
        {alert.text}
      </Alert>
    ));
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

export function ApplyRunReviewBody({ run }: { run: ApplyRun }) {
  const { messages } = useTranslation();
  const queryClient = useQueryClient();
  const jobQuery = useJob(run.jobId);
  const fillPlanQuery = useApplyFillPlan(run.id);
  const review = useApplyRunReview(run);
  const flags = applyRunFlags(run);
  const artifactNames = Object.keys(run.artifacts);
  const manualUrl = fillPlanQuery.data?.applyUrl ?? jobQuery.data?.url;
  const [extensionAvailable] = useState(isExtensionBridgeAvailable);
  const [extensionPending, setExtensionPending] = useState(false);
  const [extensionError, setExtensionError] = useState<string | null>(null);

  const handleFillWithExtension = () => {
    if (!extensionAvailable) {
      review.sendReview('fill_with_extension');
      return;
    }
    setExtensionPending(true);
    setExtensionError(null);
    void requestExtensionFill(run.id)
      .then((result) => {
        if (result.ok) {
          void queryClient.invalidateQueries({
            queryKey: APPLY_RUNS_QUERY_KEY,
          });
        } else {
          setExtensionError(result.error);
        }
      })
      .finally(() => {
        setExtensionPending(false);
      });
  };

  return (
    <Stack spacing={3}>
      <ReviewHeader run={run} job={jobQuery.data} />
      <ReviewActionBar
        run={run}
        flags={flags}
        review={review}
        manualUrl={manualUrl}
        extensionAvailable={extensionAvailable}
        pending={review.pending || extensionPending}
        onFillWithExtension={handleFillWithExtension}
      />
      <ReviewAlerts
        run={run}
        review={review.reviewMutation}
        redraft={review.redraftMutation}
        extensionError={extensionError}
      />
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
      <ApplyArtifactsCard runId={run.id} artifactNames={artifactNames} />
      <TailoringCardGate run={run} />
      <ApplyRunOutcome run={run} />
    </Stack>
  );
}
