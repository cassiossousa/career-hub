import { EmptyState, ToggleChip } from '@career-hub/ui/components';
import { Button, Grid, Stack, Typography } from '@mui/material';
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useMemo,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { SkeletonGrid } from '../../components/AsyncStatus/AsyncStatus';
import { QueryGate } from '../../components/AsyncStatus/QueryStatus';
import { FilterBar } from '../../components/FilterBar/FilterBar';
import { JobCard } from '../../components/JobCard/JobCard';
import { useTranslation } from '../../i18n/Provider';
import { useJobs, useVisibleJobs } from '../../services/api/jobs';
import { useRankJobs } from '../../services/api/match';
import { hasExplicitSalaryRange } from '../../services/jobMeta';
import type { Job } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
import { JobDuplicates } from './JobDuplicates';

/** /api/match/rank accepts at most 200 job ids per call. */
const RANK_JOB_LIMIT = 200;

function useJobRanking(filteredJobs: Job[] | undefined) {
  const [rankByMatch, setRankByMatch] = useState(false);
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
  return { scoreByJobId, rankByMatch, setRankByMatch, shownJobs };
}

interface JobListToolbarProps {
  count: number;
  trackedOnly: boolean;
  salaryRangeOnly: boolean;
  rankByMatch: boolean;
  onToggleTracked: () => void;
  onToggleSalary: () => void;
  onToggleRank: () => void;
}

function JobListToolbar({
  count,
  trackedOnly,
  salaryRangeOnly,
  rankByMatch,
  onToggleTracked,
  onToggleSalary,
  onToggleRank,
}: JobListToolbarProps) {
  const { messages } = useTranslation();
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
    >
      <Typography component="h2" variant="h6">
        {messages.jobs.title} ({count})
      </Typography>
      <ToggleChip
        label={messages.jobs.trackedOnly}
        active={trackedOnly}
        onToggle={onToggleTracked}
      />
      <ToggleChip
        label={messages.jobs.salaryRangeOnly}
        active={salaryRangeOnly}
        onToggle={onToggleSalary}
      />
      <ToggleChip
        label={messages.jobs.rankByMatch}
        active={rankByMatch}
        onToggle={onToggleRank}
      />
    </Stack>
  );
}

function JobCardGrid({
  jobs,
  scoreByJobId,
  onOpen,
}: {
  jobs: Job[];
  scoreByJobId: Map<number, number>;
  onOpen: (id: number) => void;
}) {
  return (
    <Grid container spacing={2}>
      {jobs.map((job) => (
        <Grid size={{ xs: 12, md: 6 }} key={job.id}>
          <JobCard
            job={job}
            matchScore={scoreByJobId.get(job.id)}
            onClick={() => {
              onOpen(job.id);
            }}
            data-agent-id="job-card"
          />
        </Grid>
      ))}
    </Grid>
  );
}

function JobsEmptyState({
  filtered,
  onClear,
}: {
  filtered: boolean;
  onClear: () => void;
}) {
  const { messages } = useTranslation();
  if (!filtered) {
    return <EmptyState title={messages.jobs.noJobs} />;
  }
  return (
    <EmptyState
      title={messages.jobs.noJobsMatching}
      action={
        <Button
          variant="outlined"
          size="small"
          onClick={onClear}
          data-agent-id="button-clear-filters"
        >
          {messages.jobs.clearFilters}
        </Button>
      }
    />
  );
}

interface JobListNarrowing {
  trackedOnly: boolean;
  salaryRangeOnly: boolean;
  setTrackedOnly: Dispatch<SetStateAction<boolean>>;
  setSalaryRangeOnly: Dispatch<SetStateAction<boolean>>;
}

function JobResults({
  shown,
  list,
  ranking,
  emptyState,
  onOpen,
}: {
  shown: Job[];
  list: JobListNarrowing;
  ranking: ReturnType<typeof useJobRanking>;
  emptyState: ReactNode;
  onOpen: (id: number) => void;
}) {
  if (shown.length === 0) {
    return <>{emptyState}</>;
  }
  return (
    <Stack spacing={2}>
      <JobListToolbar
        count={shown.length}
        trackedOnly={list.trackedOnly}
        salaryRangeOnly={list.salaryRangeOnly}
        rankByMatch={ranking.rankByMatch}
        onToggleTracked={() => {
          list.setTrackedOnly((current) => !current);
        }}
        onToggleSalary={() => {
          list.setSalaryRangeOnly((current) => !current);
        }}
        onToggleRank={() => {
          ranking.setRankByMatch((current) => !current);
        }}
      />
      <JobCardGrid
        jobs={shown}
        scoreByJobId={ranking.scoreByJobId}
        onOpen={onOpen}
      />
      <JobDuplicates />
    </Stack>
  );
}

function useJobListQuery() {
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
  return {
    jobsQuery,
    baseJobs: visibleJobs ?? jobsQuery.data?.jobs,
    hasActiveFilters,
    resetFilters,
  };
}

function useNarrowingFilters() {
  const [trackedOnly, setTrackedOnly] = useState(false);
  const [salaryRangeOnly, setSalaryRangeOnly] = useState(false);
  return { trackedOnly, setTrackedOnly, salaryRangeOnly, setSalaryRangeOnly };
}

function useFilteredJobs(
  baseJobs: Job[] | undefined,
  trackedOnly: boolean,
  salaryRangeOnly: boolean,
) {
  return useMemo(
    () =>
      baseJobs?.filter(
        (job) =>
          (!trackedOnly || job.applicationStatus != null) &&
          (!salaryRangeOnly || hasExplicitSalaryRange(job)),
      ),
    [baseJobs, salaryRangeOnly, trackedOnly],
  );
}

function useJobListJobs() {
  const query = useJobListQuery();
  const narrowing = useNarrowingFilters();
  const filteredJobs = useFilteredJobs(
    query.baseJobs,
    narrowing.trackedOnly,
    narrowing.salaryRangeOnly,
  );
  const hasNarrowingView = narrowing.trackedOnly || narrowing.salaryRangeOnly;
  const clearViewFilters = () => {
    query.resetFilters();
    narrowing.setTrackedOnly(false);
    narrowing.setSalaryRangeOnly(false);
  };

  return {
    jobsQuery: query.jobsQuery,
    filteredJobs,
    ...narrowing,
    hasActiveFilters: query.hasActiveFilters,
    hasNarrowingView,
    clearViewFilters,
  };
}

export function JobList() {
  const navigate = useNavigate();
  const { messages } = useTranslation();
  const list = useJobListJobs();
  const ranking = useJobRanking(list.filteredJobs);
  const emptyState = (
    <JobsEmptyState
      filtered={list.hasActiveFilters || list.hasNarrowingView}
      onClear={list.clearViewFilters}
    />
  );

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h5">
        {messages.jobs.title}
      </Typography>
      <FilterBar />
      <QueryGate
        query={list.jobsQuery}
        subject={messages.jobs.title}
        isEmpty={(page) => page.jobs.length === 0}
        empty={emptyState}
        loading={<SkeletonGrid variant="card" count={6} />}
      >
        {() => (
          <JobResults
            shown={ranking.shownJobs ?? []}
            list={list}
            ranking={ranking}
            emptyState={emptyState}
            onOpen={(id) => {
              void navigate(routePaths.jobDetail(id.toString()));
            }}
          />
        )}
      </QueryGate>
    </Stack>
  );
}
