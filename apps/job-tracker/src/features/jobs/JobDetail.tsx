import { Button, Stack } from '@mui/material';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { EmptyState } from '../../components/AsyncStatus/AsyncStatus';
import { QueryGate } from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';
import { useApplications } from '../../services/api/applications';
import { useJob } from '../../services/api/jobs';
import type { Application } from '../../services/types/application';
import type { Job } from '../../services/types/job';
import { JobInfoCard } from './JobDetailActionRows';
import { AppliedConfirmDialog, MatchCard } from './JobDetailCards';
import { useJobActions } from './jobDetailActions';

interface JobDetailContentProps {
  job: Job;
  existingApplication: Application | undefined;
  applicationsLoading: boolean;
  onCreateError: () => void;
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
        data-agent-id="button-back"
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
