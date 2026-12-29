import { mountAppRoot, ThemeProviders } from '@career-hub/ui/components';
import { createBrandedTheme, systemThemeMode } from '@career-hub/ui/theme';
import { App } from '../../src/ui/options/OptionsApp';

mountAppRoot(
  <ThemeProviders theme={createBrandedTheme(systemThemeMode())}>
    <App />
  </ThemeProviders>,
);
