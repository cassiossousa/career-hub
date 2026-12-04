import { createBrandedTheme, systemThemeMode } from '@career-hub/ui/theme';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import {
  type ComponentType,
  createElement,
  type ReactElement,
  StrictMode,
} from 'react';
import { createRoot } from 'react-dom/client';

const theme = createBrandedTheme(systemThemeMode());

export function MountRoot({ App }: { App: ComponentType }): ReactElement {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <App />
    </ThemeProvider>
  );
}

export function mountRoot(node: ReactElement): void {
  const container = document.getElementById('root');
  if (container === null) throw new Error('Missing #root element');
  createRoot(container).render(createElement(StrictMode, null, node));
}
