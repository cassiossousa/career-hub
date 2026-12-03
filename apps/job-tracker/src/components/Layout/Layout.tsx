import {
  createLanguageOptions,
  LanguageSwitcher,
  SkipLink,
  ThemeModeToggle,
} from '@career-hub/ui/components';
import MenuIcon from '@mui/icons-material/Menu';
import {
  AppBar,
  Box,
  IconButton,
  Stack,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { appRoutes } from '../../app/routes';
import { useTranslation } from '../../i18n/Provider';
import { useUIStore } from '../../store/uiStore';
import type { Locale, Translation } from '../../types/i18n';
import { DRAWER_WIDTH, Sidebar } from '../Sidebar/Sidebar';

function titleForPath(
  pathname: string,
  nav: Translation['navigation'],
): string {
  const match = appRoutes
    .filter(
      (route) =>
        route.navLabel !== undefined &&
        (route.path === '/'
          ? pathname === '/'
          : pathname.startsWith(route.path)),
    )
    .toSorted((a, b) => b.path.length - a.path.length)[0];
  return match?.navLabel === undefined ? 'Job Tracker' : match.navLabel(nav);
}

interface AppBarControlsProps {
  isMobile: boolean;
  onMenuToggle: () => void;
  menuLabel: string;
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
  themeLightLabel: string;
  themeDarkLabel: string;
  locale: Locale;
  languageOptions: ReturnType<typeof createLanguageOptions<Locale>>;
  onLocaleChange: (locale: Locale) => void;
}

interface HeaderControlsProps {
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
  themeLightLabel: string;
  themeDarkLabel: string;
  locale: Locale;
  languageOptions: ReturnType<typeof createLanguageOptions<Locale>>;
  onLocaleChange: (locale: Locale) => void;
}

function HeaderControls({
  themeMode,
  onToggleTheme,
  themeLightLabel,
  themeDarkLabel,
  locale,
  languageOptions,
  onLocaleChange,
}: HeaderControlsProps) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <ThemeModeToggle
        mode={themeMode}
        onToggle={onToggleTheme}
        ariaLabel={themeMode === 'dark' ? themeLightLabel : themeDarkLabel}
      />
      <LanguageSwitcher
        locale={locale}
        options={languageOptions}
        onLocaleChange={onLocaleChange}
      />
    </Stack>
  );
}

const APP_BAR_SX = {
  bgcolor: 'background.paper',
  color: 'text.primary',
  borderBottom: 1,
  borderColor: 'divider',
  width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
  marginInlineStart: { md: `${DRAWER_WIDTH}px` },
} as const;

function LayoutAppBar({
  isMobile,
  onMenuToggle,
  menuLabel,
  themeMode,
  onToggleTheme,
  themeLightLabel,
  themeDarkLabel,
  locale,
  languageOptions,
  onLocaleChange,
}: AppBarControlsProps) {
  return (
    <AppBar position="fixed" color="inherit" sx={APP_BAR_SX}>
      <Toolbar>
        {isMobile && (
          <IconButton
            color="inherit"
            edge="start"
            onClick={onMenuToggle}
            aria-label={menuLabel}
            sx={{ marginInlineEnd: 2 }}
          >
            <MenuIcon />
          </IconButton>
        )}
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          Job Tracker
        </Typography>
        <HeaderControls
          themeMode={themeMode}
          onToggleTheme={onToggleTheme}
          themeLightLabel={themeLightLabel}
          themeDarkLabel={themeDarkLabel}
          locale={locale}
          languageOptions={languageOptions}
          onLocaleChange={onLocaleChange}
        />
      </Toolbar>
    </AppBar>
  );
}

function LayoutMain({ children }: { children: React.ReactNode }) {
  return (
    <Box
      component="main"
      id="main-content"
      tabIndex={-1}
      sx={{
        flexGrow: 1,
        minWidth: 0,
        p: 3,
        width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
      }}
    >
      <Toolbar />
      {children}
    </Box>
  );
}

function languageOptionsFor(nav: Translation['navigation']) {
  return createLanguageOptions<Locale>([
    { flag: 'us', value: 'en', ariaLabel: nav.switchToEnglish },
    { flag: 'br', value: 'pt-BR', ariaLabel: nav.switchToPortuguese },
  ]);
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { pathname } = useLocation();
  const { themeMode, toggleThemeMode } = useUIStore();
  const { locale, messages, onLocaleChange } = useTranslation();

  useEffect(() => {
    document.title = `${titleForPath(pathname, messages.navigation)} | Job Tracker`;
  }, [pathname, messages.navigation]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };
  const nav = messages.navigation;

  return (
    <Box sx={{ display: 'flex' }}>
      <SkipLink href="#main-content" label={nav.skipToContent} />
      <LayoutAppBar
        isMobile={isMobile}
        onMenuToggle={handleDrawerToggle}
        menuLabel={nav.menu}
        themeMode={themeMode}
        onToggleTheme={toggleThemeMode}
        themeLightLabel={nav.switchToLightMode}
        themeDarkLabel={nav.switchToDarkMode}
        locale={locale}
        languageOptions={languageOptionsFor(nav)}
        onLocaleChange={onLocaleChange}
      />
      <Sidebar open={mobileOpen} onClose={handleDrawerToggle} />
      <LayoutMain>{children}</LayoutMain>
    </Box>
  );
}
