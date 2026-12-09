import { StatusChip } from '@career-hub/ui/components';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplyRunStatusChip } from '../../components/ApplyRunStatusChip/ApplyRunStatusChip';
import { useTranslation } from '../../i18n/Provider';
import { isGenericFormRun } from '../../services/applyReview';
import type { ApplyRun } from '../../services/types/applyRun';
import { ApplyTailoringCard } from './ApplyTailoringCard';
import type { useApplyRunReview } from './applyRunReviewState';

export function ReviewHeader({ run }: { run: ApplyRun }) {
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
        <StatusChip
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

export function ReviewAlerts({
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

export function TailoringCardGate({ run }: { run: ApplyRun }) {
  if (run.status !== 'ready_for_review' && run.status !== 'needs_human') {
    return null;
  }
  return (
    <ApplyTailoringCard jobId={run.jobId} applicationId={run.applicationId} />
  );
}
