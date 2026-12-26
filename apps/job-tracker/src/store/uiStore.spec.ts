import {
  storageGetJson,
  storageRemoveItem,
  storageSetJson,
} from '../app/storage';
import { UI_STORAGE_KEY, useUIStore } from './uiStore';

describe('useUIStore', () => {
  beforeEach(() => {
    storageRemoveItem(UI_STORAGE_KEY);
    useUIStore.setState({
      isManualJobFormOpen: false,
      isCommandPaletteOpen: false,
      recommendationMinMatchScore: null,
      onboardingCompleted: false,
    });
  });

  it('opens and closes the manual job form', () => {
    expect(useUIStore.getState().isManualJobFormOpen).toBe(false);
    useUIStore.getState().openManualJobForm();
    expect(useUIStore.getState().isManualJobFormOpen).toBe(true);
    useUIStore.getState().closeManualJobForm();
    expect(useUIStore.getState().isManualJobFormOpen).toBeFalsy();
  });

  it('toggles the command palette without persisting it', () => {
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);

    useUIStore.getState().openCommandPalette();
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(true);

    useUIStore.getState().toggleCommandPalette();
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);

    useUIStore.getState().toggleCommandPalette();
    useUIStore.getState().closeCommandPalette();
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);
    expect(storageGetJson(UI_STORAGE_KEY) ?? {}).not.toHaveProperty(
      'isCommandPaletteOpen',
    );
  });

  it('toggles theme mode between light and dark', () => {
    const initial = useUIStore.getState().themeMode;
    useUIStore.getState().toggleThemeMode();
    expect(useUIStore.getState().themeMode).not.toBe(initial);
    useUIStore.getState().toggleThemeMode();
    expect(useUIStore.getState().themeMode).toBe(initial);
  });

  it('persists form-open and theme changes to storage', () => {
    const initialTheme = useUIStore.getState().themeMode;

    useUIStore.getState().openManualJobForm();
    expect(storageGetJson(UI_STORAGE_KEY)).toMatchObject({
      isManualJobFormOpen: true,
      themeMode: initialTheme,
    });

    useUIStore.getState().toggleThemeMode();
    expect(storageGetJson(UI_STORAGE_KEY)).toMatchObject({
      isManualJobFormOpen: true,
      themeMode: initialTheme === 'dark' ? 'light' : 'dark',
    });

    useUIStore.getState().closeManualJobForm();
    expect(storageGetJson(UI_STORAGE_KEY)).toMatchObject({
      isManualJobFormOpen: false,
    });
  });

  it('sets and persists the recommendation minimum match score', () => {
    useUIStore.getState().setRecommendationMinMatchScore(50);
    expect(useUIStore.getState().recommendationMinMatchScore).toBe(50);
    expect(storageGetJson(UI_STORAGE_KEY)).toMatchObject({
      recommendationMinMatchScore: 50,
    });

    useUIStore.getState().setRecommendationMinMatchScore(null);
    expect(useUIStore.getState().recommendationMinMatchScore).toBeNull();
    expect(storageGetJson(UI_STORAGE_KEY)).toMatchObject({
      recommendationMinMatchScore: null,
    });
  });

  it('completes onboarding once and persists the flag', () => {
    expect(useUIStore.getState().onboardingCompleted).toBe(false);

    useUIStore.getState().completeOnboarding();

    expect(useUIStore.getState().onboardingCompleted).toBe(true);
    expect(storageGetJson(UI_STORAGE_KEY)).toMatchObject({
      onboardingCompleted: true,
    });
  });
});

async function freshUIStore(seed: unknown): Promise<typeof useUIStore> {
  jest.resetModules();
  if (seed === undefined) {
    storageRemoveItem(UI_STORAGE_KEY);
  } else {
    storageSetJson(UI_STORAGE_KEY, seed);
  }
  const mod = await import('./uiStore');
  return mod.useUIStore;
}

describe('useUIStore hydration', () => {
  it('hydrates every persisted UI field', async () => {
    const store = await freshUIStore({
      isManualJobFormOpen: true,
      themeMode: 'dark',
      recommendationMinMatchScore: 80,
    });
    expect(store.getState().isManualJobFormOpen).toBe(true);
    expect(store.getState().themeMode).toBe('dark');
    expect(store.getState().recommendationMinMatchScore).toBe(80);
  });

  it('hydrates the recommendation minimum match score', async () => {
    const store = await freshUIStore({ recommendationMinMatchScore: 80 });
    expect(store.getState().recommendationMinMatchScore).toBe(80);
  });

  it('hydrates the onboarding completion flag', async () => {
    const store = await freshUIStore({ onboardingCompleted: true });
    expect(store.getState().onboardingCompleted).toBe(true);
  });

  it('defaults the minimum match score to null when missing or invalid', async () => {
    const missing = await freshUIStore(undefined);
    expect(missing.getState().recommendationMinMatchScore).toBeNull();

    const invalid = await freshUIStore({ recommendationMinMatchScore: 500 });
    expect(invalid.getState().recommendationMinMatchScore).toBeNull();
  });
});
