import { Alert, Button, Chip, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplyRunStatusChip } from '../../components/ApplyRunStatusChip/ApplyRunStatusChip';
import { useTranslation } from '../../i18n/Provider';
import {
  useApplyFillPlan,
  useRedraftApplyRun,
  useReviewApplyRun,
} from '../../services/api/applyRuns';
import { useJob } from '../../services/api/jobs';
import {
  dirtyAnswerEdits,
  draftAnswersFromRun,
  isGenericFormRun,
} from '../../services/applyReview';
import type { ApplyRun, ApplyRunReview } from '../../services/types/applyRun';
import { ApplyAnswersCard } from './ApplyAnswersCard';
import { ApplyArtifactsCard } from './ApplyArtifactsCard';
import { ApplyRunActions } from './ApplyRunActions';
import { ApplyRunOutcome } from './ApplyRunOutcome';
import { ApplyTailoringCard } from './ApplyTailoringCard';

function applyRunFlags(run: ApplyRun) {
  return {
    editable:
      run.status === 'ready_for_review' ||
      (run.status === 'needs_human' && run.formFields.length > 0),
    reviewable: run.status === 'ready_for_review',
    retryable: run.status === 'failed' || run.status === 'needs_human',
  };
}

function useRedraftApply(
  run: ApplyRun,
  setDraft: React.Dispatch<React.SetStateAction<Record<string, string>>>,
) {
  const redraftMutation = useRedraftApplyRun();

  const redraft = () => {
    redraftMutation.mutate(
      { id: run.id },
      {
        onSuccess: (updated) => {
          setDraft(draftAnswersFromRun(updated));
        },
      },
    );
  };

  const redraftField = (fieldKey: string) => {
    redraftMutation.mutate(
      { id: run.id, fieldKey },
      {
        onSuccess: (updated) => {
          const next = updated.proposedAnswers[fieldKey];
          setDraft((prev) => ({ ...prev, [fieldKey]: next?.value ?? '' }));
        },
      },
    );
  };

  return { redraftMutation, redraft, redraftField };
}

function useReviewSends(run: ApplyRun, draft: Record<string, string>) {
  const reviewMutation = useReviewApplyRun();

  const sendReview = (action: ApplyRunReview['action']) => {
    reviewMutation.mutate({ id: run.id, review: { action } });
  };

  const saveAnswers = () => {
    const edits = dirtyAnswerEdits(draft, run);
    if (Object.keys(edits).length === 0) return;
    reviewMutation.mutate({
      id: run.id,
      review: { action: 'edit', answers: edits },
    });
  };

  const approve = () => {
    const edits = dirtyAnswerEdits(draft, run);
    if (Object.keys(edits).length === 0) {
      sendReview('approve');
      return;
    }
    reviewMutation.mutate(
      { id: run.id, review: { action: 'edit', answers: edits } },
      {
        onSuccess: () => {
          reviewMutation.mutate({
            id: run.id,
            review: { action: 'approve' },
          });
        },
      },
    );
  };

  return {
    reviewMutation,
    sendReview,
    saveAnswers,
    approve,
    dirty: Object.keys(dirtyAnswerEdits(draft, run)).length > 0,
  };
}

function useApplyRunReview(run: ApplyRun) {
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    draftAnswersFromRun(run),
  );
  const redraft = useRedraftApply(run, setDraft);
  const review = useReviewSends(run, draft);

  return {
    draft,
    setDraft,
    dirty: review.dirty,
    pending:
      review.reviewMutation.isPending || redraft.redraftMutation.isPending,
    reviewMutation: review.reviewMutation,
    redraftMutation: redraft.redraftMutation,
    redraft: redraft.redraft,
    redraftField: redraft.redraftField,
    sendReview: review.sendReview,
    saveAnswers: review.saveAnswers,
    approve: review.approve,
  };
}

function ReviewHeader({ run }: { run: ApplyRun }) {
  const { messages } = useTranslation();
  return (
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
        <Chip
          size="small"
          variant="outlined"
          label={messages.apply.providers[run.provider]}
        />
      </Stack>
      <Button component={RouterLink} to={routePaths.jobs} size="small">
        {messages.common.back}
      </Button>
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

function reviewAlertEntries(
  run: ApplyRun,
  review: ReturnType<typeof useApplyRunReview>['reviewMutation'],
  redraft: ReturnType<typeof useApplyRunReview>['redraftMutation'],
  messages: ReturnType<typeof useTranslation>['messages'],
): ReviewAlert[] {
  return [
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
  return reviewAlertEntries(run, review, redraft, messages)
    .filter((alert) => alert.show)
    .map((alert) => (
      <Alert key={alert.id} severity={alert.severity}>
        {alert.text}
      </Alert>
    ));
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

function TailoringCardGate({ run }: { run: ApplyRun }) {
  if (run.status !== 'ready_for_review' && run.status !== 'needs_human') {
    return null;
  }
  return (
    <ApplyTailoringCard jobId={run.jobId} applicationId={run.applicationId} />
  );
}

export function ApplyRunReviewBody({ run }: { run: ApplyRun }) {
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
      <ApplyAnswersCard
        run={run}
        draft={review.draft}
        disabled={!flags.editable || review.pending}
        onChange={(key, value) => {
          review.setDraft((prev) => ({ ...prev, [key]: value }));
        }}
        onRedraftField={flags.editable ? review.redraftField : undefined}
      />
      <ApplyArtifactsCard runId={run.id} artifactNames={artifactNames} />
      <TailoringCardGate run={run} />
      <ApplyRunOutcome run={run} />
    </Stack>
  );
}
