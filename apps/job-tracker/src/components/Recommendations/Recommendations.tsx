import { EmptyState } from '@career-hub/ui/components';
import { Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { useTranslation } from '../../i18n/Provider';
import { useJobs, useVisibleJobs } from '../../services/api/jobs';
import type { Job } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
import { useUIStore } from '../../store/uiStore';
import { SkeletonGrid } from '../AsyncStatus/AsyncStatus';
import { QueryGate } from '../AsyncStatus/QueryStatus';
import { JobCard } from '../JobCard/JobCard';
import {
  type RecommendedJob,
  type RecommendedJobsResult,
  useRecommendedJobs,
} from './useRecommendedJobs';

interface RecommendationsBodyProps {
  result: RecommendedJobsResult;
  onJobClick: (job: Job) => void;
  title: string;
  emptyTitle: string;
  belowFloorTitle: string;
  viewAllLabel: string;
}

function RecommendedJobList({
  jobs,
  onJobClick,
}: {
  jobs: RecommendedJob[];
  onJobClick: (job: Job) => void;
}) {
  return (
    <Stack spacing={2}>
      {jobs.map(({ job, matchScore }) => (
        <JobCard
          key={job.id}
          job={job}
          matchScore={matchScore}
          onClick={() => {
            onJobClick(job);
          }}
          data-agent-id={`job-card-${job.id}`}
        />
      ))}
    </Stack>
  );
}

function ViewAllButton({ label }: { label: string }) {
  return (
    <Button
      component={RouterLink}
      to={routePaths.jobs}
      size="small"
      sx={{ alignSelf: 'flex-start' }}
    >
      {label}
    </Button>
  );
}

function RecommendationsBody({
  result,
  onJobClick,
  title,
  emptyTitle,
  belowFloorTitle,
  viewAllLabel,
}: RecommendationsBodyProps) {
  if (result.kind === 'empty') {
    return result.belowFloor ? (
      <EmptyState
        title={belowFloorTitle}
        action={<ViewAllButton label={viewAllLabel} />}
      />
    ) : (
      <EmptyState title={emptyTitle} />
    );
  }
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        {title}
      </Typography>
      {result.kind === 'loading' ? (
        <SkeletonGrid variant="row" count={3} />
      ) : (
        <>
          <RecommendedJobList jobs={result.jobs} onJobClick={onJobClick} />
          <ViewAllButton label={viewAllLabel} />
        </>
      )}
    </Stack>
  );
}

export function Recommendations() {
  const navigate = useNavigate();
  const { messages } = useTranslation();
  const { level, location, area, remoteOnly, maxAgeDays, search } =
    useFilterStore();
  const minScore = useUIStore((state) => state.recommendationMinMatchScore);
  const jobsQuery = useJobs({
    level,
    location,
    area,
    remoteOnly: remoteOnly || undefined,
    maxAgeDays,
    preset: 'profile',
  });

  const visibleJobs = useVisibleJobs(jobsQuery.data?.jobs, search);
  const result = useRecommendedJobs(visibleJobs, minScore);

  return (
    <QueryGate
      query={jobsQuery}
      subject={messages.dashboard.recommendations.title}
      isEmpty={(page) => page.jobs.length === 0}
      empty={
        <EmptyState
          title={messages.dashboard.recommendations.noRecommendations}
        />
      }
      loading={<SkeletonGrid variant="row" count={3} />}
    >
      {() => (
        <RecommendationsBody
          result={result}
          onJobClick={(job) => {
            void navigate(routePaths.jobDetail(job.id.toString()));
          }}
          title={messages.dashboard.recommendations.title}
          emptyTitle={messages.dashboard.recommendations.noRecommendations}
          belowFloorTitle={messages.dashboard.recommendations.noStrongMatches}
          viewAllLabel={messages.dashboard.recommendations.viewAll}
        />
      )}
    </QueryGate>
  );
}
