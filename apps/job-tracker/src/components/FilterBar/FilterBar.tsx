import {
  Button,
  Chip,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { useId } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { JOB_AREAS, JOB_LEVELS } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
import { useUrlSyncedFilters } from './useUrlSyncedFilters';

const ageOptions = [
  { value: 1, key: 'oneDay' },
  { value: 7, key: 'sevenDays' },
  { value: 30, key: 'thirtyDays' },
  { value: 90, key: 'ninetyDays' },
] as const;

interface EnumSelectProps<T extends string> {
  label: string;
  allLabel: string;
  value: T | '';
  onChange: (value: T | undefined) => void;
  options: readonly T[];
  renderOption: (option: T) => string;
}

function EnumSelect<T extends string>({
  label,
  allLabel,
  value,
  onChange,
  options,
  renderOption,
}: EnumSelectProps<T>) {
  const labelId = useId();

  return (
    <FormControl size="small" sx={{ minWidth: 150 }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        value={value}
        label={label}
        onChange={(e) => {
          onChange(e.target.value === '' ? undefined : (e.target.value as T));
        }}
      >
        <MenuItem value="">{allLabel}</MenuItem>
        {options.map((option) => (
          <MenuItem key={option} value={option}>
            {renderOption(option)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

interface NullableNumberSelectProps {
  label: string;
  allLabel: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  options: readonly { value: number; label: string }[];
  minWidth: number;
}

function NullableNumberSelect({
  label,
  allLabel,
  value,
  onChange,
  options,
  minWidth,
}: NullableNumberSelectProps) {
  const labelId = useId();

  return (
    <FormControl size="small" sx={{ minWidth }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select<string | number>
        labelId={labelId}
        value={value ?? ''}
        label={label}
        onChange={(e) => {
          onChange(e.target.value === '' ? undefined : Number(e.target.value));
        }}
      >
        <MenuItem value="">{allLabel}</MenuItem>
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function SearchFilter() {
  const { messages } = useTranslation();
  const { search, setSearch } = useFilterStore();
  return (
    <TextField
      size="small"
      label={messages.dashboard.filterBar.search}
      value={search ?? ''}
      onChange={(e) => {
        setSearch(e.target.value || undefined);
      }}
      sx={{ minWidth: 180 }}
    />
  );
}

function LocationFilter() {
  const { messages } = useTranslation();
  const { location, setLocation } = useFilterStore();
  return (
    <TextField
      size="small"
      label={messages.dashboard.filterBar.location}
      value={location || ''}
      onChange={(e) => {
        setLocation(e.target.value || undefined);
      }}
      sx={{ minWidth: 170 }}
    />
  );
}

function LevelAreaFilters() {
  const { messages } = useTranslation();
  const { level, area, setLevel, setArea } = useFilterStore();
  const filterBar = messages.dashboard.filterBar;
  return (
    <>
      <EnumSelect
        label={filterBar.level}
        allLabel={filterBar.allOption}
        value={level ?? ''}
        onChange={setLevel}
        options={JOB_LEVELS}
        renderOption={(l) => messages.jobs.levels[l]}
      />
      <EnumSelect
        label={filterBar.area}
        allLabel={filterBar.allOption}
        value={area ?? ''}
        onChange={setArea}
        options={JOB_AREAS}
        renderOption={(a) => messages.jobs.areas[a]}
      />
    </>
  );
}

function RemoteOnlyFilter() {
  const { messages } = useTranslation();
  const { remoteOnly, setRemoteOnly } = useFilterStore();
  return (
    <FormControlLabel
      control={
        <Switch
          checked={remoteOnly}
          onChange={(e) => {
            setRemoteOnly(e.target.checked);
          }}
        />
      }
      label={messages.dashboard.filterBar.remoteOnly}
    />
  );
}

function AgeFilter() {
  const { messages } = useTranslation();
  const { maxAgeDays, setMaxAgeDays } = useFilterStore();
  const filterBar = messages.dashboard.filterBar;
  const ageLabels = {
    oneDay: filterBar.ageOptions.oneDay,
    sevenDays: filterBar.ageOptions.sevenDays,
    thirtyDays: filterBar.ageOptions.thirtyDays,
    ninetyDays: filterBar.ageOptions.ninetyDays,
  } as const;
  return (
    <NullableNumberSelect
      label={filterBar.maxAgeDays}
      allLabel={filterBar.allOption}
      value={maxAgeDays}
      onChange={setMaxAgeDays}
      minWidth={160}
      options={ageOptions.map((opt) => ({
        value: opt.value,
        label: ageLabels[opt.key],
      }))}
    />
  );
}

function ProfilePresetFilter() {
  const { messages } = useTranslation();
  const { preset, setPreset } = useFilterStore();
  return (
    <FormControlLabel
      control={
        <Switch
          checked={preset === 'profile'}
          onChange={(e) => {
            setPreset(e.target.checked ? 'profile' : null);
          }}
        />
      }
      label={messages.dashboard.filterBar.useProfileFilters}
    />
  );
}

function ResetFiltersButton() {
  const { messages } = useTranslation();
  const { resetFilters } = useFilterStore();
  return (
    <Button
      onClick={resetFilters}
      variant="text"
      size="small"
      sx={{ marginInlineStart: { sm: 'auto' } }}
    >
      {messages.dashboard.filterBar.reset}
    </Button>
  );
}

function ActiveFilterChip() {
  const { level, location, area, remoteOnly, maxAgeDays, preset, search } =
    useFilterStore();
  const activeCount = [
    level,
    location,
    area,
    remoteOnly,
    maxAgeDays !== undefined,
    preset,
    search,
  ].filter(Boolean).length;
  if (activeCount === 0) return null;
  return (
    <Chip
      label={String(activeCount)}
      size="small"
      color="primary"
      variant="outlined"
      aria-label={`${activeCount} active filters`}
    />
  );
}

export function FilterBar() {
  useUrlSyncedFilters();

  return (
    <Stack
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 2, alignItems: 'center' }}
    >
      <ActiveFilterChip />
      <SearchFilter />
      <LevelAreaFilters />
      <LocationFilter />
      <RemoteOnlyFilter />
      <AgeFilter />
      <ProfilePresetFilter />
      <ResetFiltersButton />
    </Stack>
  );
}
