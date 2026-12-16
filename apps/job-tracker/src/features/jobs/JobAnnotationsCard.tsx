import { Button, Card, CardContent, Stack } from '@mui/material';
import { JobFavoriteButton } from '../../components/JobCard/JobFavoriteButton';
import { useTranslation } from '../../i18n/Provider';
import {
  useDiscardJob,
  useRestoreJob,
} from '../../services/api/jobAnnotations';
import type { Job } from '../../services/types/job';
import { JobNotesSection } from './JobNotesSection';

function DiscardJobButton({ job }: { job: Job }) {
  const { messages } = useTranslation();
  const discardMutation = useDiscardJob();
  return (
    <Button
      size="small"
      variant="outlined"
      color="warning"
      disabled={discardMutation.isPending}
      onClick={() => {
        discardMutation.mutate(job.id);
      }}
      data-agent-id="button-discard-job"
    >
      {messages.jobs.discardJob}
    </Button>
  );
}

function RestoreJobButton({ job }: { job: Job }) {
  const { messages } = useTranslation();
  const restoreMutation = useRestoreJob();
  return (
    <Button
      size="small"
      variant="outlined"
      disabled={restoreMutation.isPending}
      onClick={() => {
        restoreMutation.mutate(job.id);
      }}
      data-agent-id="button-restore-job"
    >
      {messages.jobs.restoreJob}
    </Button>
  );
}

function JobAnnotationActions({ job }: { job: Job }) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      <JobFavoriteButton job={job} />
      {job.discardedAt != null ? (
        <RestoreJobButton job={job} />
      ) : (
        <DiscardJobButton job={job} />
      )}
    </Stack>
  );
}

export function JobAnnotationsCard({ job }: { job: Job }) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <JobAnnotationActions job={job} />
          <JobNotesSection jobId={job.id} />
        </Stack>
      </CardContent>
    </Card>
  );
}
