import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  Stack,
  Typography,
} from '@mui/material';
import { formatJobSalary } from '../../services/jobMeta';
import type { Job } from '../../services/types/job';
import { JobAgeBadge } from '../JobAgeBadge/JobAgeBadge';
import { JobChips } from './JobCardChips';

interface JobCardProps {
  job: Job;
  onClick?: () => void;
  matchScore?: number | undefined;
  'data-agent-id'?: string | undefined;
}

function JobCardDetails({ job }: { job: Job }) {
  const salary = formatJobSalary(job);
  const meta = [salary, job.contractType].filter(Boolean).join(' | ');
  return (
    <CardContent>
      <Stack spacing={1}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <Typography variant="h6" component="h3">
            {job.title}
          </Typography>
          <JobAgeBadge job={job} />
        </Box>
        <Typography variant="subtitle1" color="text.secondary">
          {job.company}
        </Typography>
        {meta !== '' && (
          <Typography variant="body2" color="text.secondary">
            {meta}
          </Typography>
        )}
      </Stack>
    </CardContent>
  );
}

export function JobCard({
  job,
  onClick,
  matchScore,
  'data-agent-id': agentId,
}: JobCardProps) {
  return (
    <Card>
      {onClick ? (
        <CardActionArea
          onClick={onClick}
          data-agent-id={agentId ?? 'card-action-area-details'}
        >
          <JobCardDetails job={job} />
        </CardActionArea>
      ) : (
        <JobCardDetails job={job} />
      )}
      <JobChips job={job} matchScore={matchScore} />
    </Card>
  );
}
