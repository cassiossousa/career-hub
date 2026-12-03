import {
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplicationStatusChip } from '../../components/ApplicationStatusChip/ApplicationStatusChip';
import {
  EmptyState,
  QueryGate,
} from '../../components/AsyncStatus/AsyncStatus';
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { JobAgeBadge } from '../../components/JobAgeBadge/JobAgeBadge';
import { MatchPanel } from '../../components/MatchPanel/MatchPanel';
import { useTranslation } from '../../i18n/Provider';
import {
  useApplications,
  useCreateApplication,
  useUpdateApplication,
} from '../../services/api/applications';
import { useEnqueueApplyRun } from '../../services/api/applyRuns';
import { useJob } from '../../services/api/jobs';
import { isFilteredResult } from '../../services/filterResult';
import { formatJobSalary, isJobStale } from '../../services/jobMeta';
import type { Application } from '../../services/types/application';
import type { Job } from '../../services/types/job';

const renderedAtMs = Date.now();

interface JobActions {
  isCreating: boolean;
  isUpdating: boolean;
  isEnqueuePending: boolean;
  saveForLater: () => void;
  almostApply: () => void;
  markAsApplied: () => void;
}

interface JobActionDeps {
  job: Job;
  existingApplication: Application | undefined;
  onCreateError: () => void;
  setConfirmApplied: (open: boolean) => void;
  createApplication: ReturnType<typeof useCreateApplication>['mutate'];
  updateApplication: ReturnType<typeof useUpdateApplication>['mutate'];
  enqueueApply: ReturnType<typeof useEnqueueApplyRun>['mutate'];
  navigate: ReturnType<typeof useNavigate>;
}

function enqueueRunOrOpenApplication(
  applicationId: number,
  enqueueApply: JobActionDeps['enqueueApply'],
  navigate: JobActionDeps['navigate'],
) {
  enqueueApply(applicationId, {
    onSuccess: (run) => {
      void navigate(routePaths.applyRun(String(run.id)));
    },
    onError: () => {
      void navigate(routePaths.applicationDetail(String(applicationId)));
    },
  });
}

function saveJobForLater(deps: JobActionDeps) {
  deps.createApplication(
    { jobId: deps.job.id, status: 'saved' },
    { onError: deps.onCreateError },
  );
}

function almostApplyJob(deps: JobActionDeps) {
  deps.createApplication(
    { jobId: deps.job.id, status: 'saved' },
    {
      onError: deps.onCreateError,
      onSuccess: (application) => {
        enqueueRunOrOpenApplication(
          application.id,
          deps.enqueueApply,
          deps.navigate,
        );
      },
    },
  );
}

function markApplicationApplied(deps: JobActionDeps) {
  deps.setConfirmApplied(false);
  if (deps.existingApplication === undefined) {
    deps.createApplication(
      {
        jobId: deps.job.id,
        status: 'applied',
        appliedAt: new Date().toISOString().slice(0, 10),
      },
      { onError: deps.onCreateError },
    );
    return;
  }
  deps.updateApplication({
    id: deps.existingApplication.id,
    data: {
      status: 'applied',
      appliedAt:
        deps.existingApplication.appliedAt ??
        new Date().toISOString().slice(0, 10),
    },
  });
}

function useJobActions(
  job: Job,
  existingApplication: Application | undefined,
  onCreateError: () => void,
  setConfirmApplied: (open: boolean) => void,
): JobActions {
  const navigate = useNavigate();
  const { mutate: createApplication, isPending: isCreating } =
    useCreateApplication();
  const { mutate: updateApplication, isPending: isUpdating } =
    useUpdateApplication();
  const { mutate: enqueueApply, isPending: isEnqueuePending } =
    useEnqueueApplyRun();

  const deps: JobActionDeps = {
    job,
    existingApplication,
    onCreateError,
    setConfirmApplied,
    createApplication,
    updateApplication,
    enqueueApply,
    navigate,
  };

  return {
    isCreating,
    isUpdating,
    isEnqueuePending,
    saveForLater: () => {
      saveJobForLater(deps);
    },
    almostApply: () => {
      almostApplyJob(deps);
    },
    markAsApplied: () => {
      markApplicationApplied(deps);
    },
  };
}

function JobChips({ job }: { job: Job }) {
  const { messages } = useTranslation();
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      <Chip
        label={messages.jobs.levels[job.level]}
        size="small"
        variant="outlined"
      />
      <Chip
        label={messages.jobs.areas[job.area]}
        size="small"
        variant="outlined"
      />
      <Chip label={job.location} size="small" variant="outlined" />
      {job.remote && (
        <Chip
          label={messages.jobs.remote}
          size="small"
          color="primary"
          variant="outlined"
        />
      )}
      {isJobStale(job) && (
        <Chip
          label={messages.jobs.possiblyExpired}
          size="small"
          color="warning"
          variant="outlined"
        />
      )}
    </Stack>
  );
}

function FilterResultNote({ job }: { job: Job }) {
  const { messages } = useTranslation();
  if (!isFilteredResult(job.filterResult)) {
    return null;
  }
  return (
    <Typography variant="body2" color="warning.main">
      {messages.jobs.filterResult[job.filterResult]}
    </Typography>
  );
}

function JobHeader({ job }: { job: Job }) {
  const salary = formatJobSalary(job);
  const meta = [salary, job.contractType]
    .filter((part): part is string => part !== null && part !== '')
    .join(' | ');
  return (
    <>
      <Stack
        direction="row"
        sx={{
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Typography
          component="h1"
          variant="h4"
          sx={{ overflowWrap: 'anywhere' }}
        >
          {job.title}
        </Typography>
        <JobAgeBadge job={job} />
      </Stack>
      <Typography component="p" variant="h6" color="text.secondary">
        {job.company}
      </Typography>
      {meta !== '' && (
        <Typography variant="body2" color="text.secondary">
          {meta}
        </Typography>
      )}
      <JobChips job={job} />
      <FilterResultNote job={job} />
      <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
        {job.description}
      </Typography>
    </>
  );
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
      >
        {messages.jobs.saveForLater}
      </Button>
      <Button
        variant="contained"
        onClick={actions.almostApply}
        disabled={pending}
      >
        {pending ? messages.apply.almostApplying : messages.apply.almostApply}
      </Button>
      <Button
        variant="outlined"
        onClick={onRequestMarkApplied}
        disabled={pending}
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
}: {
  job: Job;
  existingApplication: Application | undefined;
  applicationsLoading: boolean;
  actions: JobActions;
  onRequestMarkApplied: () => void;
}) {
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

function FollowUpLabel({ application }: { application: Application }) {
  const { messages, locale } = useTranslation();
  if (application.followUpAt == null) {
    return null;
  }
  const overdue = new Date(application.followUpAt).getTime() <= renderedAtMs;
  return (
    <Typography
      variant="body2"
      color={overdue ? 'warning.main' : 'text.secondary'}
    >
      {messages.applications.followUp}:{' '}
      {new Date(application.followUpAt).toLocaleString(locale)}
    </Typography>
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
      >
        {enqueueApply.isPending
          ? messages.apply.almostApplying
          : messages.apply.almostApply}
      </Button>
      <Button variant="outlined" onClick={onMarkApplied} disabled={pending}>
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
      <FollowUpLabel application={application} />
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

interface JobDetailContentProps {
  job: Job;
  existingApplication: Application | undefined;
  applicationsLoading: boolean;
  onCreateError: () => void;
}

function JobInfoCard({
  job,
  existingApplication,
  applicationsLoading,
  actions,
  onRequestMarkApplied,
}: {
  job: Job;
  existingApplication: Application | undefined;
  applicationsLoading: boolean;
  actions: JobActions;
  onRequestMarkApplied: () => void;
}) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <JobHeader job={job} />
          <JobActionsRow
            job={job}
            existingApplication={existingApplication}
            applicationsLoading={applicationsLoading}
            actions={actions}
            onRequestMarkApplied={onRequestMarkApplied}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}

function MatchCard({
  job,
  applicationId,
}: {
  job: Job;
  applicationId: number | undefined;
}) {
  const { messages } = useTranslation();
  return (
    <Card>
      <CardContent>
        <Typography component="h2" variant="h6" gutterBottom>
          {messages.match.title}
        </Typography>
        <MatchPanel jobId={job.id} applicationId={applicationId} />
      </CardContent>
    </Card>
  );
}

function AppliedConfirmDialog({
  open,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { messages } = useTranslation();
  return (
    <ConfirmDialog
      open={open}
      title={messages.jobs.appliedConfirmTitle}
      body={messages.jobs.appliedConfirmBody}
      confirmLabel={messages.jobs.markApplied}
      cancelLabel={messages.common.cancel}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

function JobDetailContent({
  job,
  existingApplication,
  applicationsLoading,
  onCreateError,
}: JobDetailContentProps) {
  const { messages } = useTranslation();
  const navigate = useNavigate();
  const [confirmApplied, setConfirmApplied] = useState(false);
  const actions = useJobActions(
    job,
    existingApplication,
    onCreateError,
    setConfirmApplied,
  );
  return (
    <Stack spacing={3}>
      <Button
        onClick={() => {
          void navigate(routePaths.jobs);
        }}
      >
        {messages.common.back}
      </Button>
      <JobInfoCard
        job={job}
        existingApplication={existingApplication}
        applicationsLoading={applicationsLoading}
        actions={actions}
        onRequestMarkApplied={() => {
          setConfirmApplied(true);
        }}
      />
      <MatchCard job={job} applicationId={existingApplication?.id} />
      <AppliedConfirmDialog
        open={confirmApplied}
        onConfirm={actions.markAsApplied}
        onCancel={() => {
          setConfirmApplied(false);
        }}
      />
    </Stack>
  );
}

function parseJobId(id: string | undefined): number | null {
  const parsed = id ? Number.parseInt(id, 10) : Number.NaN;
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const { messages } = useTranslation();
  const jobId = parseJobId(id);
  const jobQuery = useJob(jobId ?? 0, {
    enabled: jobId !== null,
  });
  const applicationsQuery = useApplications({
    jobId: jobId ?? undefined,
  });

  if (jobId === null) {
    return <EmptyState title={messages.jobs.notFound} />;
  }

  return (
    <QueryGate
      query={jobQuery}
      subject={messages.jobs.title}
      empty={<EmptyState title={messages.jobs.notFound} />}
    >
      {(job) => (
        <JobDetailContent
          job={job}
          existingApplication={applicationsQuery.data?.applications[0]}
          applicationsLoading={applicationsQuery.isLoading}
          onCreateError={() => {
            void applicationsQuery.refetch();
          }}
        />
      )}
    </QueryGate>
  );
}
