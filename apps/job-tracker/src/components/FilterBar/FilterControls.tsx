import {
  Button,
  Chip,
  FormControlLabel,
  Switch,
  TextField,
} from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { JOB_AREAS, JOB_LEVELS } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
import { EnumSelect, NullableNumberSelect } from './FilterSelects';

const ageOptions = [
  { value: 1, key: 'oneDay' },
  { value: 7, key: 'sevenDays' },
  { value: 30, key: 'thirtyDays' },
  { value: 90, key: 'ninetyDays' },
] as const;

export function SearchFilter() {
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
      data-agent-id="text-field-search"
    />
  );
}

export function LocationFilter() {
  const { messages } = useTranslation();
  const { location, setLocation } = useFilterStore();
  return (
    <TextField
      size="small"
      label={messages.dashboard.filterBar.location}
      value={location ?? ''}
      onChange={(e) => {
        setLocation(e.target.value || undefined);
      }}
      sx={{ minWidth: 170 }}
      data-agent-id="text-field-location"
    />
  );
}

export function LevelAreaFilters() {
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
        data-agent-id="enum-select-level"
      />
      <EnumSelect
        label={filterBar.area}
        allLabel={filterBar.allOption}
        value={area ?? ''}
        onChange={setArea}
        options={JOB_AREAS}
        renderOption={(a) => messages.jobs.areas[a]}
        data-agent-id="enum-select-area"
      />
    </>
  );
}

export function RemoteOnlyFilter() {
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
          data-agent-id="switch"
        />
      }
      label={messages.dashboard.filterBar.remoteOnly}
    />
  );
}

export function AgeFilter() {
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
      data-agent-id="nullable-number-select-max-age-days"
    />
  );
}

export function ProfilePresetFilter() {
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
          data-agent-id="switch-2"
        />
      }
      label={messages.dashboard.filterBar.useProfileFilters}
    />
  );
}

export function ResetFiltersButton() {
  const { messages } = useTranslation();
  const { resetFilters } = useFilterStore();
  return (
    <Button
      onClick={resetFilters}
      variant="text"
      size="small"
      sx={{ marginInlineStart: { sm: 'auto' } }}
      data-agent-id="button-reset"
    >
      {messages.dashboard.filterBar.reset}
    </Button>
  );
}

export function ActiveFilterChip() {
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
