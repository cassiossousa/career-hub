import { EmptyState } from '@career-hub/ui/components';
import { Button, Stack } from '@mui/material';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { QueryGate } from '../../components/AsyncStatus/QueryStatus';
import { MatchCard } from '../../components/MatchPanel/MatchCard';
import { SalaryBenchmarkCard } from '../../components/SalaryBenchmarkCard/SalaryBenchmarkCard';
import { useTranslation } from '../../i18n/Provider';
import {
  useApplications,
  useCreateApplication,
  useUpdateApplication,
} from '../../services/api/applications';
import { useEnqueueApplyRun } from '../../services/api/applyRuns';
import { useJob } from '../../services/api/jobs';
import type { Application } from '../../services/types/application';
import type { Job } from '../../services/types/job';
import { type JobActions, JobInfoCard } from './JobDetailActionRows';
import { AppliedConfirmDialog } from './JobDetailCards';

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

interface JobDetailContentProps {
  job: Job;
  existingApplication: Application | undefined;
  applicationsLoading: boolean;
  onCreateError: () => void;
}

function BackToJobsButton() {
  const { messages } = useTranslation();
  const navigate = useNavigate();
  return (
    <Button
      onClick={() => {
        void navigate(routePaths.jobs);
      }}
      data-agent-id="button-back"
    >
      {messages.common.back}
    </Button>
  );
}

function JobDetailContent({
  job,
  existingApplication,
  applicationsLoading,
  onCreateError,
}: JobDetailContentProps) {
  const [confirmApplied, setConfirmApplied] = useState(false);
  const actions = useJobActions(
    job,
    existingApplication,
    onCreateError,
    setConfirmApplied,
  );
  return (
    <Stack spacing={3}>
      <BackToJobsButton />
      <JobInfoCard
        job={job}
        existingApplication={existingApplication}
        applicationsLoading={applicationsLoading}
        actions={actions}
        onRequestMarkApplied={() => {
          setConfirmApplied(true);
        }}
      />
      <SalaryBenchmarkCard
        jobId={job.id}
        applicationId={existingApplication?.id}
      />
      <MatchCard jobId={job.id} applicationId={existingApplication?.id} />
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
