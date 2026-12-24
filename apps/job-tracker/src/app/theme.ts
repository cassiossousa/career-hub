import { createBrandedTheme, type ThemeMode } from '@career-hub/ui/theme';
import { createTheme } from '@mui/material/styles';

// App-level refinements layered on the shared branded theme. Kept local to
// job-tracker so portfolio rendering is unaffected.
const appThemeOverrides = {
  shape: { borderRadius: 10 },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none' },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          border: '1px solid',
          borderColor: 'divider',
          boxShadow: 'none',
        },
      },
    },
  },
} as const;

export const appThemes: Record<ThemeMode, ReturnType<typeof createTheme>> = {
  light: createTheme(createBrandedTheme('light'), appThemeOverrides),
  dark: createTheme(createBrandedTheme('dark'), appThemeOverrides),
};
