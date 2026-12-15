import {
  storageGetItem,
  storageRemoveItem,
  storageSetJson,
} from '../app/storage';
import { FILTERS_STORAGE_KEY, useFilterStore } from './filterStore';

describe('useFilterStore', () => {
  beforeEach(() => {
    storageRemoveItem(FILTERS_STORAGE_KEY);
    useFilterStore.getState().resetFilters();
  });

  it('persists filter changes to storage', () => {
    useFilterStore.getState().setLevel('senior');
    const stored = storageGetItem(FILTERS_STORAGE_KEY);
    expect(stored).not.toBeNull();
    if (stored === null) throw new Error('expected persisted filters');
    const parsed: unknown = JSON.parse(stored);
    expect(parsed).toMatchObject({ level: 'senior' });
  });

  it('resetFilters clears all filters and persisted state', () => {
    const store = useFilterStore.getState();
    store.setLevel('senior');
    store.setRemoteOnly(true);
    store.setMaxAgeDays(30);
    store.resetFilters();

    const state = useFilterStore.getState();
    expect(state.level).toBeUndefined();
    expect(state.remoteOnly).toBe(false);
    expect(state.maxAgeDays).toBeUndefined();
    expect(state.preset).toBeNull();
  });

  it('toggles profile preset', () => {
    useFilterStore.getState().setPreset('profile');
    expect(useFilterStore.getState().preset).toBe('profile');
    useFilterStore.getState().setPreset(null);
    expect(useFilterStore.getState().preset).toBeNull();
  });

  it('updates area, age and location filters', () => {
    const store = useFilterStore.getState();
    store.setArea('backend');
    store.setMaxAgeDays(30);
    store.setLocation('São Paulo');

    const state = useFilterStore.getState();
    expect(state.area).toBe('backend');
    expect(state.maxAgeDays).toBe(30);
    expect(state.location).toBe('São Paulo');
  });

  it('persists the cleared state on resetFilters', () => {
    const store = useFilterStore.getState();
    store.setLevel('senior');
    store.setRemoteOnly(true);
    store.setPreset('profile');
    store.resetFilters();

    const stored = storageGetItem(FILTERS_STORAGE_KEY);
    expect(stored).not.toBeNull();
    if (stored === null) throw new Error('expected persisted filters');
    expect(JSON.parse(stored)).toEqual({
      level: undefined,
      location: undefined,
      area: undefined,
      remoteOnly: false,
      maxAgeDays: undefined,
      preset: null,
      search: undefined,
    });
  });
});

async function freshFilterStore(seed: unknown): Promise<typeof useFilterStore> {
  jest.resetModules();
  if (seed === undefined) {
    storageRemoveItem(FILTERS_STORAGE_KEY);
  } else {
    storageSetJson(FILTERS_STORAGE_KEY, seed);
  }
  const mod = await import('./filterStore');
  return mod.useFilterStore;
}

describe('useFilterStore hydration', () => {
  it('hydrates every persisted filter field', async () => {
    const store = await freshFilterStore({
      level: 'senior',
      location: 'São Paulo',
      area: 'backend',
      remoteOnly: true,
      maxAgeDays: 30,
      preset: 'profile',
      search: 'react',
    });

    const state = store.getState();
    expect(state.level).toBe('senior');
    expect(state.location).toBe('São Paulo');
    expect(state.area).toBe('backend');
    expect(state.remoteOnly).toBe(true);
    expect(state.maxAgeDays).toBe(30);
    expect(state.preset).toBe('profile');
    expect(state.search).toBe('react');
  });

  it('falls back to defaults when persisted state is missing or invalid', async () => {
    const missing = await freshFilterStore(undefined);
    expect(missing.getState().remoteOnly).toBe(false);
    expect(missing.getState().preset).toBeNull();

    const invalid = await freshFilterStore({
      level: 'not-a-level',
      remoteOnly: 'yes',
      preset: 'bogus',
    });
    expect(invalid.getState().level).toBeUndefined();
    expect(invalid.getState().remoteOnly).toBe(false);
    expect(invalid.getState().preset).toBeNull();
  });
});
