import { Button, Card, CardContent, Stack } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplicationStatusChip } from '../../components/ApplicationStatusChip/ApplicationStatusChip';
import { FollowUpText } from '../../components/FollowUpText/FollowUpText';
import { useTranslation } from '../../i18n/Provider';
import { useEnqueueApplyRun } from '../../services/api/applyRuns';
import type { Application } from '../../services/types/application';
import type { Job } from '../../services/types/job';
import { JobHeader } from './JobDetailCards';

export interface JobActions {
  isCreating: boolean;
  isUpdating: boolean;
  isEnqueuePending: boolean;
  saveForLater: () => void;
  almostApply: () => void;
  markAsApplied: () => void;
}

interface JobDetailSectionProps {
  job: Job;
  existingApplication: Application | undefined;
  applicationsLoading: boolean;
  actions: JobActions;
  onRequestMarkApplied: () => void;
}

function NewApplicationButtons({
  actions,
  onRequestMarkApplied,
}: {
  actions: JobActions;
  onRequestMarkApplied: () => void;
}) {
  const { messages } = useTranslation();
  const pending = actions.isCreating || actions.isEnqueuePending;
  return (
    <>
      <Button
        variant="outlined"
        onClick={actions.saveForLater}
        disabled={pending}
        data-agent-id="button-save-for-later"
      >
        {messages.jobs.saveForLater}
      </Button>
      <Button
        variant="contained"
        onClick={actions.almostApply}
        disabled={pending}
        data-agent-id="button"
      >
        {pending ? messages.apply.almostApplying : messages.apply.almostApply}
      </Button>
      <Button
        variant="outlined"
        onClick={onRequestMarkApplied}
        disabled={pending}
        data-agent-id="button-mark-applied"
      >
        {messages.jobs.markApplied}
      </Button>
    </>
  );
}

function JobActionsRow({
  job,
  existingApplication,
  applicationsLoading,
  actions,
  onRequestMarkApplied,
}: JobDetailSectionProps) {
  const { messages } = useTranslation();
  const pending = actions.isCreating || actions.isUpdating;
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
      <Button
        variant="contained"
        href={job.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        {messages.common.view}
      </Button>
      {!applicationsLoading &&
        (existingApplication === undefined ? (
          <NewApplicationButtons
            actions={actions}
            onRequestMarkApplied={onRequestMarkApplied}
          />
        ) : (
          <ApplicationActionRow
            application={existingApplication}
            onMarkApplied={onRequestMarkApplied}
            pending={pending}
          />
        ))}
    </Stack>
  );
}

function SavedApplicationActions({
  application,
  pending,
  onMarkApplied,
}: {
  application: Application;
  pending: boolean;
  onMarkApplied: () => void;
}) {
  const { messages } = useTranslation();
  const navigate = useNavigate();
  const enqueueApply = useEnqueueApplyRun();
  if (application.status !== 'saved') {
    return null;
  }
  return (
    <>
      <Button
        variant="contained"
        disabled={pending || enqueueApply.isPending}
        onClick={() => {
          enqueueApply.mutate(application.id, {
            onSuccess: (run) => {
              void navigate(routePaths.applyRun(String(run.id)));
            },
          });
        }}
        data-agent-id="button-2"
      >
        {enqueueApply.isPending
          ? messages.apply.almostApplying
          : messages.apply.almostApply}
      </Button>
      <Button
        variant="outlined"
        onClick={onMarkApplied}
        disabled={pending}
        data-agent-id="button-mark-applied-2"
      >
        {messages.jobs.markApplied}
      </Button>
    </>
  );
}

function ApplicationActionRow({
  application,
  onMarkApplied,
  pending,
}: {
  application: Application;
  onMarkApplied: () => void;
  pending: boolean;
}) {
  const { messages } = useTranslation();
  return (
    <>
      <ApplicationStatusChip status={application.status} />
      <FollowUpText
        application={application}
        variant="body2"
        respectTerminalStatuses={false}
        includeTime
      />
      <SavedApplicationActions
        application={application}
        pending={pending}
        onMarkApplied={onMarkApplied}
      />
      <Button
        component={RouterLink}
        to={routePaths.applicationDetail(application.id.toString())}
        variant="outlined"
      >
        {messages.applications.viewApplication}
      </Button>
    </>
  );
}

export function JobInfoCard(props: JobDetailSectionProps) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <JobHeader job={props.job} />
          <JobActionsRow {...props} />
        </Stack>
      </CardContent>
    </Card>
  );
}
