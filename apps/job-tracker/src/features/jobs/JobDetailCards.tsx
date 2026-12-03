import { Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { JobAgeBadge } from '../../components/JobAgeBadge/JobAgeBadge';
import { MatchPanel } from '../../components/MatchPanel/MatchPanel';
import { useTranslation } from '../../i18n/Provider';
import { isFilteredResult } from '../../services/filterResult';
import { formatJobSalary, isJobStale } from '../../services/jobMeta';
import type { Job } from '../../services/types/job';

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

export function JobHeader({ job }: { job: Job }) {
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

export function MatchCard({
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

export function AppliedConfirmDialog({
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
