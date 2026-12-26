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
import { PageHeader } from '../../components/PageHeader/PageHeader';
import { useTranslation } from '../../i18n/Provider';
import { useJobs, useVisibleJobs } from '../../services/api/jobs';
import {
  RANK_JOB_LIMIT,
  useRankedJobScores,
  useRankJobs,
} from '../../services/api/match';
import { hasExplicitSalaryRange, type MatchGaps } from '../../services/jobMeta';
import type { Job, JobFilter } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
import { useUIStore } from '../../store/uiStore';
import { JobDuplicates } from './JobDuplicates';

function useJobRanking(filteredJobs: Job[] | undefined) {
  const [rankByMatch, setRankByMatch] = useState(false);
  const rankIds = (filteredJobs?.map((job) => job.id) ?? []).slice(
    0,
    RANK_JOB_LIMIT,
  );
  const rankQuery = useRankJobs(rankIds, {}, { enabled: rankIds.length > 0 });
  const { scoreByJobId, gapsByJobId } = useRankedJobScores(rankQuery);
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
  return { scoreByJobId, gapsByJobId, rankByMatch, setRankByMatch, shownJobs };
}

interface JobListToolbarProps {
  count: number;
  list: JobListNarrowing;
  rankByMatch: boolean;
  onToggleRank: () => void;
}

function NarrowingToggleChips({ list }: { list: JobListNarrowing }) {
  const { messages } = useTranslation();
  return (
    <>
      <ToggleChip
        label={messages.jobs.trackedOnly}
        active={list.trackedOnly}
        onToggle={() => {
          list.setTrackedOnly((current) => !current);
        }}
      />
      <ToggleChip
        label={messages.jobs.salaryRangeOnly}
        active={list.salaryRangeOnly}
        onToggle={() => {
          list.setSalaryRangeOnly((current) => !current);
        }}
      />
      <ToggleChip
        label={messages.jobs.favoritesOnly}
        active={list.favoritesOnly}
        onToggle={() => {
          list.setFavoritesOnly((current) => !current);
        }}
      />
      <ToggleChip
        label={messages.jobs.discardedOnly}
        active={list.discardedOnly}
        onToggle={() => {
          list.setDiscardedOnly((current) => !current);
        }}
      />
    </>
  );
}

function JobListToolbar({
  count,
  list,
  rankByMatch,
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
      <NarrowingToggleChips list={list} />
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
  gapsByJobId,
  onOpen,
}: {
  jobs: Job[];
  scoreByJobId: Map<number, number>;
  gapsByJobId: Map<number, MatchGaps>;
  onOpen: (id: number) => void;
}) {
  return (
    <Grid container spacing={2}>
      {jobs.map((job) => (
        <Grid size={{ xs: 12, md: 6 }} key={job.id}>
          <JobCard
            job={job}
            matchScore={scoreByJobId.get(job.id)}
            matchGaps={gapsByJobId.get(job.id)}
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
  const openManualJobForm = useUIStore((state) => state.openManualJobForm);
  if (!filtered) {
    return (
      <EmptyState
        title={messages.jobs.noJobs}
        action={
          <Button
            variant="contained"
            size="small"
            onClick={openManualJobForm}
            data-agent-id="button-add-first-job"
          >
            {messages.navigation.addJob}
          </Button>
        }
      />
    );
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
  favoritesOnly: boolean;
  discardedOnly: boolean;
  setTrackedOnly: Dispatch<SetStateAction<boolean>>;
  setSalaryRangeOnly: Dispatch<SetStateAction<boolean>>;
  setFavoritesOnly: Dispatch<SetStateAction<boolean>>;
  setDiscardedOnly: Dispatch<SetStateAction<boolean>>;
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
        list={list}
        rankByMatch={ranking.rankByMatch}
        onToggleRank={() => {
          ranking.setRankByMatch((current) => !current);
        }}
      />
      <JobCardGrid
        jobs={shown}
        scoreByJobId={ranking.scoreByJobId}
        gapsByJobId={ranking.gapsByJobId}
        onOpen={onOpen}
      />
      <JobDuplicates />
    </Stack>
  );
}

function useAnnotationView() {
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [discardedOnly, setDiscardedOnly] = useState(false);
  return { favoritesOnly, setFavoritesOnly, discardedOnly, setDiscardedOnly };
}

function annotationParams(view: {
  favoritesOnly: boolean;
  discardedOnly: boolean;
}): Pick<JobFilter, 'favorite' | 'discarded'> {
  return {
    favorite: view.favoritesOnly || undefined,
    discarded: view.discardedOnly ? 'only' : undefined,
  };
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
  const annotations = useAnnotationView();

  const hasActiveFilters = [
    level,
    location,
    area,
    remoteOnly,
    maxAgeDays !== undefined,
    preset,
    search,
    annotations.favoritesOnly,
    annotations.discardedOnly,
  ].some(Boolean);

  const jobsQuery = useJobs({
    level,
    location,
    area,
    remoteOnly: remoteOnly || undefined,
    maxAgeDays,
    preset,
    ...annotationParams(annotations),
  });

  const visibleJobs = useVisibleJobs(jobsQuery.data?.jobs, search);
  return {
    jobsQuery,
    baseJobs: visibleJobs ?? jobsQuery.data?.jobs,
    hasActiveFilters,
    resetFilters,
    ...annotations,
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
  return {
    jobsQuery: query.jobsQuery,
    filteredJobs,
    ...narrowing,
    favoritesOnly: query.favoritesOnly,
    discardedOnly: query.discardedOnly,
    setFavoritesOnly: query.setFavoritesOnly,
    setDiscardedOnly: query.setDiscardedOnly,
    hasActiveFilters: query.hasActiveFilters,
    hasNarrowingView,
    clearViewFilters: () => {
      query.resetFilters();
      narrowing.setTrackedOnly(false);
      narrowing.setSalaryRangeOnly(false);
      query.setFavoritesOnly(false);
      query.setDiscardedOnly(false);
    },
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
      <PageHeader title={messages.jobs.title} />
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
