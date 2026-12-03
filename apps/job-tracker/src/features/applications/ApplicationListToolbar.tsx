import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import { useApplicationStatusMenuItems } from '../../components/ApplicationStatusSelect/ApplicationStatusSelect';
import { useTranslation } from '../../i18n/Provider';
import type { ApplicationStatus } from '../../services/types/application';
import type { useListFilters, ViewMode } from './applicationListState';

type ListFilters = ReturnType<typeof useListFilters>;

function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  children: ReactNode;
}) {
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <InputLabel>{label}</InputLabel>
      <Select
        label={label}
        value={value}
        onChange={(e) => {
          onChange(e.target.value as T);
        }}
      >
        {children}
      </Select>
    </FormControl>
  );
}

function StatusFilterSelect({
  value,
  onChange,
}: {
  value: ApplicationStatus | '';
  onChange: (value: ApplicationStatus | '') => void;
}) {
  const { messages } = useTranslation();
  const statusMenuItems = useApplicationStatusMenuItems();
  return (
    <FilterSelect
      label={messages.applications.statusLabel}
      value={value}
      onChange={onChange}
    >
      <MenuItem value="">{messages.applications.filterAll}</MenuItem>
      {statusMenuItems}
    </FilterSelect>
  );
}

function FollowUpFilterSelect({
  value,
  onChange,
}: {
  value: '' | 'due' | 'upcoming';
  onChange: (value: '' | 'due' | 'upcoming') => void;
}) {
  const { messages } = useTranslation();
  return (
    <FilterSelect
      label={messages.applications.followUp}
      value={value}
      onChange={onChange}
    >
      <MenuItem value="">{messages.applications.filterAll}</MenuItem>
      <MenuItem value="due">{messages.applications.followUpDue}</MenuItem>
      <MenuItem value="upcoming">
        {messages.applications.followUpUpcoming}
      </MenuItem>
    </FilterSelect>
  );
}

function ViewToggle({
  view,
  onChange,
}: {
  view: ViewMode;
  onChange: (view: ViewMode) => void;
}) {
  const { messages } = useTranslation();
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={view}
      onChange={(_, next: ViewMode | null) => {
        if (next !== null) onChange(next);
      }}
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
      />
      <FollowUpFilterSelect
        value={filters.followUpFilter}
        onChange={filters.setFollowUpFilter}
      />
      <ViewToggle view={filters.view} onChange={filters.setView} />
    </ToolbarRow>
  );
}

export function ListHeader({ filters }: { filters: ListFilters }) {
  const { messages } = useTranslation();
  return (
    <ToolbarRow>
      <Typography component="h1" variant="h5" sx={{ flexGrow: 1 }}>
        {messages.applications.title}
      </Typography>
      <ListToolbar filters={filters} />
    </ToolbarRow>
  );
}
