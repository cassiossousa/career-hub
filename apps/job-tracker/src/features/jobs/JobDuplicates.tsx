import { StatusChip } from '@career-hub/ui/components';
import { Card, CardContent, Stack, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { useJobDuplicates, useJobs } from '../../services/api/jobs';

export function JobDuplicates() {
  const { messages } = useTranslation();
  const duplicatesQuery = useJobDuplicates();
  const jobsQuery = useJobs();

  const groups = duplicatesQuery.data?.groups ?? [];
  if (groups.length === 0) return null;

  const jobsById = new Map(
    (jobsQuery.data?.jobs ?? []).map((job) => [job.id, job]),
  );

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="subtitle1" component="h2">
            {messages.jobs.duplicatesTitle}
          </Typography>
          {groups.map((group) => (
            <Stack
              key={group.canonicalKey}
              direction="row"
              sx={{ flexWrap: 'wrap', gap: 0.5 }}
            >
              {group.jobIds.map((jobId) => {
                const job = jobsById.get(jobId);
                return (
                  <StatusChip
                    key={jobId}
                    label={
                      job === undefined
                        ? `#${jobId}`
                        : `${job.title} - ${job.company}`
                    }
                    variant="outlined"
                  />
                );
              })}
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
