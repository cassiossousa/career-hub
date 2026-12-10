import { Stack } from '@mui/material';
import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { JOB_AREAS, JOB_LEVELS } from '../../services/types/job';
import { useFilterStore } from '../../store/filterStore';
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

const AGE_OPTIONS = [1, 7, 30, 90] as const;

function parseLevel(value: string | null) {
  return JOB_LEVELS.find((level) => level === value);
}

function parseArea(value: string | null) {
  return JOB_AREAS.find((area) => area === value);
}

function parseAge(value: string | null) {
  const days = Number(value);
  return AGE_OPTIONS.find((option) => option === days);
}

/**
 * Keeps the job filter store and the URL query string in sync so filtered
 * views are shareable and survive reloads. On first mount the URL wins over
 * persisted state; afterwards the store is the source of truth.
 */
function useUrlSyncedFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const store = useFilterStore();
  const hydratedRef = useRef(false);
  const { level, location, area, remoteOnly, maxAgeDays, preset, search } =
    store;

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    store.setLevel(parseLevel(searchParams.get('level')));
    store.setLocation(searchParams.get('location') ?? undefined);
    store.setArea(parseArea(searchParams.get('area')));
    store.setRemoteOnly(searchParams.get('remote') === '1');
    store.setMaxAgeDays(parseAge(searchParams.get('age')));
    store.setPreset(
      searchParams.get('preset') === 'profile' ? 'profile' : null,
    );
    store.setSearch(searchParams.get('q') ?? undefined);
  }, [searchParams, store]);

  useEffect(() => {
    const pairs: Array<[string, string | null | undefined]> = [
      ['level', level],
      ['location', location],
      ['area', area],
      ['remote', remoteOnly ? '1' : null],
      ['age', maxAgeDays === undefined ? null : String(maxAgeDays)],
      ['preset', preset],
      ['q', search],
    ];
    const next = new URLSearchParams();
    for (const [key, value] of pairs) {
      if (value) next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  }, [
    level,
    location,
    area,
    remoteOnly,
    maxAgeDays,
    preset,
    search,
    setSearchParams,
  ]);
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
