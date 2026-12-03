import { Stack } from '@mui/material';
import {
  ActiveFilterChip,
  AgeFilter,
  LevelAreaFilters,
  LocationFilter,
  ProfilePresetFilter,
  RemoteOnlyFilter,
  ResetFiltersButton,
  SearchFilter,
} from './FilterControls';
import { useUrlSyncedFilters } from './useUrlSyncedFilters';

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
