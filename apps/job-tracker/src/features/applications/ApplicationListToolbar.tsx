import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import type { ReactNode } from 'react';
import { PageHeader } from '../../components/PageHeader/PageHeader';
import { useTranslation } from '../../i18n/Provider';
import {
  APPLICATION_STATUS_ORDER,
  type ApplicationStatus,
} from '../../services/types/application';
import type { useListFilters, ViewMode } from './applicationListState';
import { APPLICATION_SORTS, type ApplicationSort } from './applicationSort';

// Returns the MenuItem elements (not a component) - MUI Select inspects its
// children directly, so items wrapped in a component would not register.
function useApplicationStatusMenuItems() {
  const { messages } = useTranslation();
  return APPLICATION_STATUS_ORDER.map((status) => (
    <MenuItem key={status} value={status}>
      {messages.applications.status[status]}
    </MenuItem>
  ));
}

type ListFilters = ReturnType<typeof useListFilters>;

interface AgentIdProp {
  'data-agent-id'?: string | undefined;
}

function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  children,
  'data-agent-id': agentId,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  children: ReactNode;
} & AgentIdProp) {
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <InputLabel>{label}</InputLabel>
      <Select
        label={label}
        value={value}
        onChange={(e) => {
          onChange(e.target.value as T);
        }}
        data-agent-id={agentId}
      >
        {children}
      </Select>
    </FormControl>
  );
}

function StatusFilterSelect({
  value,
  onChange,
  'data-agent-id': agentId,
}: {
  value: ApplicationStatus | '';
  onChange: (value: ApplicationStatus | '') => void;
} & AgentIdProp) {
  const { messages } = useTranslation();
  const statusMenuItems = useApplicationStatusMenuItems();
  return (
    <FilterSelect
      label={messages.applications.statusLabel}
      value={value}
      onChange={onChange}
      data-agent-id={agentId}
    >
      <MenuItem value="">{messages.applications.filterAll}</MenuItem>
      {statusMenuItems}
    </FilterSelect>
  );
}

function FollowUpFilterSelect({
  value,
  onChange,
  'data-agent-id': agentId,
}: {
  value: '' | 'due' | 'upcoming';
  onChange: (value: '' | 'due' | 'upcoming') => void;
} & AgentIdProp) {
  const { messages } = useTranslation();
  return (
    <FilterSelect
      label={messages.applications.followUp}
      value={value}
      onChange={onChange}
      data-agent-id={agentId}
    >
      <MenuItem value="">{messages.applications.filterAll}</MenuItem>
      <MenuItem value="due">{messages.applications.followUpDue}</MenuItem>
      <MenuItem value="upcoming">
        {messages.applications.followUpUpcoming}
      </MenuItem>
    </FilterSelect>
  );
}

function SortSelect({
  value,
  onChange,
  'data-agent-id': agentId,
}: {
  value: ApplicationSort;
  onChange: (value: ApplicationSort) => void;
} & AgentIdProp) {
  const { messages } = useTranslation();
  return (
    <FilterSelect
      label={messages.applications.sort.label}
      value={value}
      onChange={onChange}
      data-agent-id={agentId}
    >
      {APPLICATION_SORTS.map((sort) => (
        <MenuItem key={sort} value={sort}>
          {messages.applications.sort[sort]}
        </MenuItem>
      ))}
    </FilterSelect>
  );
}

function ViewToggle({
  view,
  onChange,
  'data-agent-id': agentId,
}: {
  view: ViewMode;
  onChange: (view: ViewMode) => void;
} & AgentIdProp) {
  const { messages } = useTranslation();
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={view}
      onChange={(_, next: ViewMode | null) => {
        if (next !== null) onChange(next);
      }}
      data-agent-id={agentId}
    >
      <ToggleButton value="table">
        {messages.applications.viewTable}
      </ToggleButton>
      <ToggleButton value="list">{messages.applications.viewList}</ToggleButton>
      <ToggleButton value="board">
        {messages.applications.viewBoard}
      </ToggleButton>
    </ToggleButtonGroup>
  );
}

export function ToolbarRow({ children }: { children: ReactNode }) {
  return (
    <Stack
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
    >
      {children}
    </Stack>
  );
}

function ListToolbar({ filters }: { filters: ListFilters }) {
  return (
    <ToolbarRow>
      <StatusFilterSelect
        value={filters.statusFilter}
        onChange={filters.setStatusFilter}
        data-agent-id="status-filter-select"
      />
      <FollowUpFilterSelect
        value={filters.followUpFilter}
        onChange={filters.setFollowUpFilter}
        data-agent-id="follow-up-filter-select"
      />
      <SortSelect
        value={filters.sort}
        onChange={filters.setSort}
        data-agent-id="sort-select"
      />
      <ViewToggle
        view={filters.view}
        onChange={filters.setView}
        data-agent-id="view-toggle"
      />
    </ToolbarRow>
  );
}

export function ListHeader({ filters }: { filters: ListFilters }) {
  const { messages } = useTranslation();
  return (
    <PageHeader
      title={messages.applications.title}
      actions={<ListToolbar filters={filters} />}
    />
  );
}
