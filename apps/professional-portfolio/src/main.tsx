import { AppErrorBoundary, SkipLink } from '@career-hub/ui/components';
import {
  createBrandedTheme,
  parseThemeMode,
  systemThemeMode,
  type ThemeMode,
} from '@career-hub/ui/theme';
import { Box, CssBaseline, GlobalStyles, ThemeProvider } from '@mui/material';
import type { createTheme } from '@mui/material/styles';
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { routePaths } from './app/routePaths';
import { storageGetItem, storageSetItem } from './app/storage';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { Home } from './features/home/Home';
import { ProjectDetails } from './features/projects/ProjectDetails';
import { Projects } from './features/projects/Projects';
import { Resume } from './features/resume/Resume';
import { WorkExperience } from './features/work-experience/WorkExperience';
import { TranslationProvider, useTranslation } from './i18n/Provider';
import { usePortfolioSiteData } from './services/portfolio/siteData';

const THEME_STORAGE_KEY = 'portfolio-theme';

const appThemes: Record<ThemeMode, ReturnType<typeof createTheme>> = {
  light: createBrandedTheme('light'),
  dark: createBrandedTheme('dark'),
};

function initialThemeMode(): ThemeMode {
  return parseThemeMode(storageGetItem(THEME_STORAGE_KEY)) ?? systemThemeMode();
}

function SkipToContent() {
  const { messages } = useTranslation();
  return (
    <SkipLink href="#main-content" label={messages.navigation.skipToContent} />
  );
}

function AppFooter() {
  const { locale } = useTranslation();
  const { asOf } = usePortfolioSiteData(locale);
  return <Footer contentUpdatedAt={asOf} />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path={routePaths.home} element={<Home />} />
      <Route path={routePaths.projects} element={<Projects />} />
      <Route path={routePaths.projectDetails} element={<ProjectDetails />} />
      <Route path={routePaths.workExperience} element={<WorkExperience />} />
      <Route path={routePaths.resume} element={<Resume />} />
      <Route path="*" element={<Navigate to={routePaths.home} replace />} />
    </Routes>
  );
}

function AppShell({
  themeMode,
  onToggleTheme,
}: {
  themeMode: ThemeMode;
  onToggleTheme: () => void;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          md: 'minmax(0, 1fr) minmax(0, 900px) minmax(0, 1fr)',
        },
        gridTemplateRows: 'auto 1fr auto',
        minHeight: '100vh',
        '@media print': { minHeight: 0 },
      }}
    >
      <Navbar themeMode={themeMode} onToggleTheme={onToggleTheme} />
      <Box
        component="main"
        id="main-content"
        tabIndex={-1}
        sx={{
          gridColumn: { xs: '1 / -1', md: '2' },
          minWidth: 0,
        }}
      >
        <AppRoutes />
      </Box>
      <AppFooter />
    </Box>
  );
}

function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(initialThemeMode);

  const toggleThemeMode = () => {
    const next: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    storageSetItem(THEME_STORAGE_KEY, next);
    setThemeMode(next);
  };

  return (
    <ThemeProvider theme={appThemes[themeMode]}>
      <CssBaseline />
      <GlobalStyles
        styles={{
          '@page': { margin: 0 },
          '@media print': { body: { margin: 0 } },
        }}
      />
      <TranslationProvider>
        <SkipToContent />
        <AppErrorBoundary>
          <AppShell themeMode={themeMode} onToggleTheme={toggleThemeMode} />
        </AppErrorBoundary>
      </TranslationProvider>
    </ThemeProvider>
  );
}

// Stale chunk after a deploy must reload, not white-screen (ChunkLoadError).
window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Missing root element');
}

createRoot(rootElement).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
