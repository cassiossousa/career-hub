import { resolvePlural } from '@career-hub/i18n';
import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  Stack,
  Typography,
} from '@mui/material';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { formatJobSalary, type MatchGaps } from '../../services/jobMeta';
import type { Job } from '../../services/types/job';
import { APPLICATION_STATUS_ACCENT_COLORS } from '../ApplicationStatusChip/statusAccent';
import { JobAgeBadge } from '../JobAgeBadge/JobAgeBadge';
import { JobChips } from './JobCardChips';

const MAX_GAP_TERMS = 3;

interface JobCardProps {
  job: Job;
  onClick?: () => void;
  matchScore?: number | undefined;
  matchGaps?: MatchGaps | undefined;
  'data-agent-id'?: string | undefined;
}

function MatchGapsText({ gaps }: { gaps: MatchGaps | undefined }) {
  const { messages, locale } = useTranslation();
  if (gaps === undefined) return null;
  const terms = gaps.missingTerms.slice(0, MAX_GAP_TERMS);
  const segments: string[] = [];
  if (terms.length > 0) {
    const overflow = gaps.missingTerms.length - terms.length;
    const suffix = overflow > 0 ? ` +${overflow}` : '';
    segments.push(
      messages.jobs.matchMissingTerms.replace(
        '{terms}',
        `${terms.join(', ')}${suffix}`,
      ),
    );
  }
  if (gaps.unmetCount > 0) {
    segments.push(
      interpolate(
        resolvePlural(messages.jobs.unmetRequirements, gaps.unmetCount, locale),
        { count: String(gaps.unmetCount) },
      ),
    );
  }
  if (segments.length === 0) return null;
  return (
    <Typography variant="caption" color="text.secondary">
      {segments.join(' · ')}
    </Typography>
  );
}

function JobCardDetails({
  job,
  matchGaps,
}: {
  job: Job;
  matchGaps: MatchGaps | undefined;
}) {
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
        <MatchGapsText gaps={matchGaps} />
      </Stack>
    </CardContent>
  );
}

export function JobCard({
  job,
  onClick,
  matchScore,
  matchGaps,
  'data-agent-id': agentId,
}: JobCardProps) {
  return (
    <Card
      sx={{
        borderLeft: '3px solid',
        borderLeftColor: job.applicationStatus
          ? APPLICATION_STATUS_ACCENT_COLORS[job.applicationStatus]
          : 'divider',
      }}
    >
      {onClick ? (
        <CardActionArea onClick={onClick} data-agent-id={agentId}>
          <JobCardDetails job={job} matchGaps={matchGaps} />
        </CardActionArea>
      ) : (
        <JobCardDetails job={job} matchGaps={matchGaps} />
      )}
      <JobChips job={job} matchScore={matchScore} />
    </Card>
  );
}
