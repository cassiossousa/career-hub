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
}

export function JobCard({ job, onClick, matchScore }: JobCardProps) {
  const salary = formatJobSalary(job);
  const meta = [salary, job.contractType].filter(Boolean).join(' | ');

  const details = (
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

  return (
    <Card>
      {onClick ? (
        <CardActionArea onClick={onClick}>{details}</CardActionArea>
      ) : (
        details
      )}
      <JobChips job={job} matchScore={matchScore} />
    </Card>
  );
}
