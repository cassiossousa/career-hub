import { Stack } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { useApplyFillPlan } from '../../services/api/applyRuns';
import { useJob } from '../../services/api/jobs';
import type { ApplyRun } from '../../services/types/applyRun';
import { ApplyArtifactsCard } from './ApplyArtifactsCard';
import { ApplyFieldGroups } from './ApplyFieldGroups';
import { ApplyReviewCard } from './ApplyReviewCard';
import { ApplyRunActions } from './ApplyRunActions';
import { ApplyRunOutcome } from './ApplyRunOutcome';
import {
  ReviewAlerts,
  ReviewHeader,
  TailoringCardGate,
} from './ApplyRunReviewParts';
import { useApplyRunReview } from './applyRunReviewState';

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
      <ReviewHeader run={run} />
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
