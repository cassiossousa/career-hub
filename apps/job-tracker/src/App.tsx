import { EmptyState } from '@career-hub/ui/components';
import { CssBaseline } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { Suspense, useState } from 'react';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router-dom';
import { SessionContext } from './app/auth';
import { appRoutes, legacyRedirectRoute, legacyRedirects } from './app/routes';
import { appThemes } from './app/theme';
import { LoadingState } from './components/AsyncStatus/AsyncStatus';
import { CommandPaletteHost } from './components/CommandPalette/CommandPaletteHost';
import { Layout } from './components/Layout/Layout';
import { ManualJobForm } from './components/ManualJobForm/ManualJobForm';
import { OnboardingDialog } from './components/Onboarding/OnboardingDialog';
import { ToastHost } from './components/ToastHost/ToastHost';
import { useTranslation } from './i18n/Provider';
import { useUIStore } from './store/uiStore';

function NotFound() {
  const { messages } = useTranslation();
  return <EmptyState title={messages.common.notFound} />;
}

function RouteFallback() {
  const { messages } = useTranslation();
  return <LoadingState label={messages.common.loading} />;
}

function AppShell() {
  return (
    <>
      <Layout>
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </Layout>
      <ManualJobForm />
      <OnboardingDialog />
      <ToastHost />
      <CommandPaletteHost />
    </>
  );
}

function createAppRouter() {
  return createBrowserRouter([
    {
      element: <AppShell />,
      children: [
        ...appRoutes.map(({ path, Component }) => ({
          path,
          element: <Component />,
        })),
        ...legacyRedirects.map(legacyRedirectRoute),
        { path: '*', element: <NotFound /> },
      ],
    },
  ]);
}

export function App() {
  const themeMode = useUIStore((state) => state.themeMode);
  const [router] = useState(createAppRouter);

  return (
    <ThemeProvider theme={appThemes[themeMode]}>
      <CssBaseline />
      <SessionContext.Provider value={null}>
        <RouterProvider router={router} />
      </SessionContext.Provider>
    </ThemeProvider>
  );
}
