import { ToggleChip } from '@career-hub/ui/components';
import { Button, Grid, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import {
  EmptyState,
  QueryGate,
  SkeletonGrid,
} from '../../components/AsyncStatus/AsyncStatus';
import { FilterBar } from '../../components/FilterBar/FilterBar';
import { JobCard } from '../../components/JobCard/JobCard';
import { useTranslation } from '../../i18n/Provider';
import { useJobs, useVisibleJobs } from '../../services/api/jobs';
import { useRankJobs } from '../../services/api/match';
import { hasExplicitSalaryRange } from '../../services/jobMeta';
import { useFilterStore } from '../../store/filterStore';
import { JobDuplicates } from './JobDuplicates';

/** /api/match/rank accepts at most 200 job ids per call. */
const RANK_JOB_LIMIT = 200;

export function JobList() {
  const navigate = useNavigate();
  const { messages } = useTranslation();
  const {
    level,
    location,
    area,
    remoteOnly,
    maxAgeDays,
    preset,
    search,
    resetFilters,
  } = useFilterStore();

  const hasActiveFilters = [
    level,
    location,
    area,
    remoteOnly,
    maxAgeDays !== undefined,
    preset,
    search,
  ].some(Boolean);

  const jobsQuery = useJobs({
    level,
    location,
    area,
    remoteOnly: remoteOnly || undefined,
    maxAgeDays,
    preset,
  });

  const visibleJobs = useVisibleJobs(jobsQuery.data?.jobs, search);
  const [trackedOnly, setTrackedOnly] = useState(false);
  const [salaryRangeOnly, setSalaryRangeOnly] = useState(false);
  const [rankByMatch, setRankByMatch] = useState(false);

  const baseJobs = visibleJobs ?? jobsQuery.data?.jobs;
  const filteredJobs = useMemo(
    () =>
      baseJobs?.filter(
        (job) =>
          (!trackedOnly || job.applicationStatus != null) &&
          (!salaryRangeOnly || hasExplicitSalaryRange(job)),
      ),
    [baseJobs, salaryRangeOnly, trackedOnly],
  );
  const rankIds = (filteredJobs?.map((job) => job.id) ?? []).slice(
    0,
    RANK_JOB_LIMIT,
  );
  const rankQuery = useRankJobs(rankIds, {}, { enabled: rankIds.length > 0 });
  const scoreByJobId = useMemo(
    () =>
      new Map(
        rankQuery.data?.results.map((entry) => [
          entry.jobId,
          entry.result.score,
        ]) ?? [],
      ),
    [rankQuery.data],
  );
  const shownJobs = useMemo(() => {
    if (!rankByMatch || scoreByJobId.size === 0 || filteredJobs === undefined) {
      return filteredJobs;
    }
    return filteredJobs.toSorted(
      (a, b) =>
        (scoreByJobId.get(b.id) ?? -1) - (scoreByJobId.get(a.id) ?? -1) ||
        a.id - b.id,
    );
  }, [rankByMatch, scoreByJobId, filteredJobs]);

  const hasNarrowingView = trackedOnly || salaryRangeOnly;
  const clearViewFilters = () => {
    resetFilters();
    setTrackedOnly(false);
    setSalaryRangeOnly(false);
  };
  const emptyState =
    hasActiveFilters || hasNarrowingView ? (
      <EmptyState
        title={messages.jobs.noJobsMatching}
        action={
          <Button variant="outlined" size="small" onClick={clearViewFilters}>
            {messages.jobs.clearFilters}
          </Button>
        }
      />
    ) : (
      <EmptyState title={messages.jobs.noJobs} />
    );

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h5">
        {messages.jobs.title}
      </Typography>
      <FilterBar />
      <QueryGate
        query={jobsQuery}
        subject={messages.jobs.title}
        isEmpty={(page) => page.jobs.length === 0}
        empty={emptyState}
        loading={<SkeletonGrid variant="card" count={6} />}
      >
        {() => {
          const shown = shownJobs ?? [];
          return shown.length === 0 ? (
            emptyState
          ) : (
            <Stack spacing={2}>
              <Stack
                direction="row"
                sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
              >
                <Typography component="h2" variant="h6">
                  {messages.jobs.title} ({shown.length})
                </Typography>
                <ToggleChip
                  label={messages.jobs.trackedOnly}
                  active={trackedOnly}
                  onToggle={() => {
                    setTrackedOnly((current) => !current);
                  }}
                />
                <ToggleChip
                  label={messages.jobs.salaryRangeOnly}
                  active={salaryRangeOnly}
                  onToggle={() => {
                    setSalaryRangeOnly((current) => !current);
                  }}
                />
                <ToggleChip
                  label={messages.jobs.rankByMatch}
                  active={rankByMatch}
                  onToggle={() => {
                    setRankByMatch((current) => !current);
                  }}
                />
              </Stack>
              <Grid container spacing={2}>
                {shown.map((job) => (
                  <Grid size={{ xs: 12, md: 6 }} key={job.id}>
                    <JobCard
                      job={job}
                      matchScore={scoreByJobId.get(job.id)}
                      onClick={() => {
                        void navigate(routePaths.jobDetail(job.id.toString()));
                      }}
                    />
                  </Grid>
                ))}
              </Grid>
              <JobDuplicates />
            </Stack>
          );
        }}
      </QueryGate>
    </Stack>
  );
}
