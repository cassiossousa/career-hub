import CssBaseline from '@mui/material/CssBaseline';
import { type Theme, ThemeProvider } from '@mui/material/styles';
import type { ReactElement, ReactNode } from 'react';

export interface ThemeProvidersProps {
  theme: Theme;
  children: ReactNode;
}

export function ThemeProviders({
  theme,
  children,
}: ThemeProvidersProps): ReactElement {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
