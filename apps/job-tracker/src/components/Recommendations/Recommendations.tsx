import { EmptyState } from '@career-hub/ui/components';
import { Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { useTranslation } from '../../i18n/Provider';
import { useJobs, useVisibleJobs } from '../../services/api/jobs';
import type { Job, JobListPage } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
import { SkeletonGrid } from '../AsyncStatus/AsyncStatus';
import { QueryGate } from '../AsyncStatus/QueryStatus';
import { JobCard } from '../JobCard/JobCard';

interface RecommendationsBodyProps {
  page: JobListPage;
  visibleJobs: Job[] | undefined;
  onJobClick: (job: Job) => void;
  title: string;
  emptyTitle: string;
  viewAllLabel: string;
}

function RecommendationsBody({
  page,
  visibleJobs,
  onJobClick,
  title,
  emptyTitle,
  viewAllLabel,
}: RecommendationsBodyProps) {
  if (visibleJobs !== undefined && visibleJobs.length === 0) {
    return <EmptyState title={emptyTitle} />;
  }
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        {title}
      </Typography>
      <Stack spacing={2}>
        {(visibleJobs ?? page.jobs).slice(0, 5).map((job) => (
          <JobCard
            key={job.id}
            job={job}
            onClick={() => {
              onJobClick(job);
            }}
            data-agent-id={`job-card-${job.id}`}
          />
        ))}
      </Stack>
      <Button
        component={RouterLink}
        to={routePaths.jobs}
        size="small"
        sx={{ alignSelf: 'flex-start' }}
      >
        {viewAllLabel}
      </Button>
    </Stack>
  );
}

export function Recommendations() {
  const navigate = useNavigate();
  const { messages } = useTranslation();
  const { level, location, area, remoteOnly, maxAgeDays, search } =
    useFilterStore();
  const jobsQuery = useJobs({
    level,
    location,
    area,
    remoteOnly: remoteOnly || undefined,
    maxAgeDays,
    preset: 'profile',
  });

  const visibleJobs = useVisibleJobs(jobsQuery.data?.jobs, search);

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
      {(page) => (
        <RecommendationsBody
          page={page}
          visibleJobs={visibleJobs}
          onJobClick={(job) => {
            void navigate(routePaths.jobDetail(job.id.toString()));
          }}
          title={messages.dashboard.recommendations.title}
          emptyTitle={messages.dashboard.recommendations.noRecommendations}
          viewAllLabel={messages.dashboard.recommendations.viewAll}
        />
      )}
    </QueryGate>
  );
}
