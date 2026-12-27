import { StatusChip } from '@career-hub/ui/components';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplyRunStatusChip } from '../../components/ApplyRunStatusChip/ApplyRunStatusChip';
import { useTranslation } from '../../i18n/Provider';
import { useApplyFillPlan } from '../../services/api/applyRuns';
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

function JobContextLine({ job }: { job: Job | undefined }) {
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
        {job.title}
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
      <JobContextLine job={job} />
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
}: {
  run: ApplyRun;
  review: ReturnType<typeof useApplyRunReview>['reviewMutation'];
  redraft: ReturnType<typeof useApplyRunReview>['redraftMutation'];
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
}: {
  run: ApplyRun;
  flags: ReturnType<typeof applyRunFlags>;
  review: ReturnType<typeof useApplyRunReview>;
  manualUrl: string | undefined;
}) {
  return (
    <ApplyRunActions
      run={run}
      editable={flags.editable}
      reviewable={flags.reviewable}
      retryable={flags.retryable}
      dirty={review.dirty}
      pending={review.pending}
      manualUrl={manualUrl}
      onSave={review.saveAnswers}
      onApprove={review.approve}
      onFillWithExtension={() => {
        review.sendReview('fill_with_extension');
      }}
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
  const jobQuery = useJob(run.jobId);
  const fillPlanQuery = useApplyFillPlan(run.id);
  const review = useApplyRunReview(run);
  const flags = applyRunFlags(run);
  const artifactNames = Object.keys(run.artifacts);
  const manualUrl = fillPlanQuery.data?.applyUrl ?? jobQuery.data?.url;

  return (
    <Stack spacing={3}>
      <ReviewHeader run={run} job={jobQuery.data} />
      <ReviewActionBar
        run={run}
        flags={flags}
        review={review}
        manualUrl={manualUrl}
      />
      <ReviewAlerts
        run={run}
        review={review.reviewMutation}
        redraft={review.redraftMutation}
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
