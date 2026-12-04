import { ToggleChip } from '@career-hub/ui/components';
import { Button, Grid, Stack, Typography } from '@mui/material';
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useMemo,
  useState,
} from 'react';
import { EmptyState } from '../../components/AsyncStatus/AsyncStatus';
import { JobCard } from '../../components/JobCard/JobCard';
import { useTranslation } from '../../i18n/Provider';
import { useRankJobs } from '../../services/api/match';
import type { Job } from '../../services/types/job';
import { JobDuplicates } from './JobDuplicates';

/** /api/match/rank accepts at most 200 job ids per call. */
const RANK_JOB_LIMIT = 200;

export function useJobRanking(filteredJobs: Job[] | undefined) {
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

export function JobsEmptyState({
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

export interface JobListNarrowing {
  trackedOnly: boolean;
  salaryRangeOnly: boolean;
  setTrackedOnly: Dispatch<SetStateAction<boolean>>;
  setSalaryRangeOnly: Dispatch<SetStateAction<boolean>>;
}

export function JobResults({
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
