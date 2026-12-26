import { ToggleChip } from '@career-hub/ui/components';
import { MenuItem, Stack, Typography } from '@mui/material';
import type { Dispatch, SetStateAction } from 'react';
import { FilterSelect } from '../../components/FilterSelect/FilterSelect';
import { useTranslation } from '../../i18n/Provider';
import { JOB_SORTS, type JobSort } from './jobSort';

export interface JobListNarrowing {
  trackedOnly: boolean;
  salaryRangeOnly: boolean;
  favoritesOnly: boolean;
  discardedOnly: boolean;
  setTrackedOnly: Dispatch<SetStateAction<boolean>>;
  setSalaryRangeOnly: Dispatch<SetStateAction<boolean>>;
  setFavoritesOnly: Dispatch<SetStateAction<boolean>>;
  setDiscardedOnly: Dispatch<SetStateAction<boolean>>;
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

function JobSortSelect({
  value,
  onChange,
  'data-agent-id': agentId,
}: {
  value: JobSort;
  onChange: (value: JobSort) => void;
  'data-agent-id'?: string | undefined;
}) {
  const { messages } = useTranslation();
  return (
    <FilterSelect
      label={messages.jobs.sort.label}
      value={value}
      onChange={onChange}
      data-agent-id={agentId}
    >
      {JOB_SORTS.map((sort) => (
        <MenuItem key={sort} value={sort}>
          {messages.jobs.sort[sort]}
        </MenuItem>
      ))}
    </FilterSelect>
  );
}

interface JobListToolbarProps {
  count: number;
  list: JobListNarrowing;
  rankByMatch: boolean;
  onToggleRank: () => void;
  sort: JobSort;
  onSortChange: (sort: JobSort) => void;
}

export function JobListToolbar({
  count,
  list,
  rankByMatch,
  onToggleRank,
  sort,
  onSortChange,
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
      <JobSortSelect
        value={sort}
        onChange={onSortChange}
        data-agent-id="job-sort-select"
      />
    </Stack>
  );
}
