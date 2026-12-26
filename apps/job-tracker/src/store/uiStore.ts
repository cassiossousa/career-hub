import { systemThemeMode, type ThemeMode } from '@career-hub/ui/theme';
import { z } from 'zod';
import { create } from 'zustand';
import { loadPersistedState, savePersistedState } from './persistedState';

const persistedUiStateSchema = z.object({
  isManualJobFormOpen: z.boolean().optional(),
  themeMode: z.enum(['light', 'dark']).optional(),
  recommendationMinMatchScore: z
    .number()
    .int()
    .min(0)
    .max(100)
    .nullable()
    .optional(),
  onboardingCompleted: z.boolean().optional(),
});

interface UIState {
  isManualJobFormOpen: boolean;
  isCommandPaletteOpen: boolean;
  themeMode: ThemeMode;
  recommendationMinMatchScore: number | null;
  onboardingCompleted: boolean;
  openManualJobForm: () => void;
  closeManualJobForm: () => void;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  toggleCommandPalette: () => void;
  toggleThemeMode: () => void;
  setRecommendationMinMatchScore: (score: number | null) => void;
  completeOnboarding: () => void;
}

/** @internal localStorage key for the persisted UI state; specs seed state through it. */
export const UI_STORAGE_KEY = 'job-tracker-ui';

const loadState = (): Partial<z.infer<typeof persistedUiStateSchema>> =>
  loadPersistedState(UI_STORAGE_KEY, persistedUiStateSchema);

const saveState = (state: UIState) => {
  savePersistedState(UI_STORAGE_KEY, {
    isManualJobFormOpen: state.isManualJobFormOpen,
    themeMode: state.themeMode,
    recommendationMinMatchScore: state.recommendationMinMatchScore,
    onboardingCompleted: state.onboardingCompleted,
  });
};

export const useUIStore = create<UIState>((set, get) => {
  const initialState = loadState();

  return {
    isManualJobFormOpen: initialState.isManualJobFormOpen ?? false,
    // Ephemeral by design: a persisted open palette would reopen on reload.
    isCommandPaletteOpen: false,
    themeMode: initialState.themeMode ?? systemThemeMode(),
    recommendationMinMatchScore:
      initialState.recommendationMinMatchScore ?? null,
    onboardingCompleted: initialState.onboardingCompleted ?? false,
    openManualJobForm: () => {
      set({ isManualJobFormOpen: true });
      saveState(get());
    },
    closeManualJobForm: () => {
      set({ isManualJobFormOpen: false });
      saveState(get());
    },
    openCommandPalette: () => {
      set({ isCommandPaletteOpen: true });
    },
    closeCommandPalette: () => {
      set({ isCommandPaletteOpen: false });
    },
    toggleCommandPalette: () => {
      set({ isCommandPaletteOpen: !get().isCommandPaletteOpen });
    },
    toggleThemeMode: () => {
      set({ themeMode: get().themeMode === 'dark' ? 'light' : 'dark' });
      saveState(get());
    },
    setRecommendationMinMatchScore: (score) => {
      set({ recommendationMinMatchScore: score });
      saveState(get());
    },
    completeOnboarding: () => {
      set({ onboardingCompleted: true });
      saveState(get());
    },
  };
});
