import { Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { SkeletonGrid } from '../../components/AsyncStatus/AsyncStatus';
import { QueryGate } from '../../components/AsyncStatus/QueryStatus';
import { FilterBar } from '../../components/FilterBar/FilterBar';
import { useTranslation } from '../../i18n/Provider';
import { useJobs, useVisibleJobs } from '../../services/api/jobs';
import { hasExplicitSalaryRange } from '../../services/jobMeta';
import type { Job } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
import { JobResults, JobsEmptyState, useJobRanking } from './JobListParts';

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
