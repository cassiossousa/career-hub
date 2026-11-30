import { createBrandedTheme, systemThemeMode } from '@career-hub/ui/theme';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import type { ComponentType, ReactElement } from 'react';

const theme = createBrandedTheme(systemThemeMode());

export function MountRoot({ App }: { App: ComponentType }): ReactElement {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <App />
    </ThemeProvider>
  );
}
