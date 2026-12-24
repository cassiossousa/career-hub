import type { ThemeMode } from '@career-hub/ui/theme';
import { AppBar, Container, Stack, Toolbar } from '@mui/material';
import { useState } from 'react';
import { routePaths } from '../app/routePaths';
import { useTranslation } from '../i18n/Provider';
import type { Translation } from '../types/i18n';
import {
  MobileNavMenu,
  NavbarActions,
  type NavLink,
  NavMenuSection,
} from './NavbarSections';

interface NavbarProps {
  themeMode?: ThemeMode;
  onToggleTheme?: () => void;
}

const NAVBAR_HEIGHT = 80;

const APPBAR_SX = {
  gridColumn: '1 / -1',
  height: NAVBAR_HEIGHT,
  borderBottom: 1,
  borderColor: 'divider',
  '@media print': { display: 'none' },
} as const;

const NAV_ROW_SX = {
  alignItems: 'center',
  justifyContent: 'space-between',
} as const;

const navigationItems = [
  {
    to: routePaths.home,
    label: (messages: Translation) => messages.navigation.home,
  },
  {
    to: routePaths.workExperience,
    label: (messages: Translation) => messages.workExperience.title,
  },
  {
    to: routePaths.projects,
    label: (messages: Translation) => messages.projects.title,
  },
  {
    to: routePaths.resume,
    label: (messages: Translation) => messages.resume.title,
  },
] satisfies {
  to: string;
  label: (messages: Translation) => string;
}[];

export function Navbar({ themeMode, onToggleTheme }: NavbarProps) {
  const { messages: t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const links: NavLink[] = navigationItems.map(({ to, label }) => ({
    to,
    label: label(t),
  }));

  return (
    <AppBar
      component="nav"
      position="sticky"
      color="default"
      elevation={0}
      sx={APPBAR_SX}
    >
      <Toolbar disableGutters sx={{ height: NAVBAR_HEIGHT }}>
        <Container maxWidth="md">
          <Stack direction="row" spacing={2} sx={NAV_ROW_SX}>
            <NavMenuSection
              links={links}
              open={mobileOpen}
              name={t.home.name}
              toggleLabel={t.navigation.toggleMenu}
              onToggle={() => {
                setMobileOpen((open) => !open);
              }}
            />
            <NavbarActions
              themeMode={themeMode}
              onToggleTheme={onToggleTheme}
            />
          </Stack>
        </Container>
      </Toolbar>

      {mobileOpen && (
        <MobileNavMenu
          links={links}
          onNavigate={() => {
            setMobileOpen(false);
          }}
        />
      )}
    </AppBar>
  );
}
