import {
  createLanguageOptions,
  LanguageSwitcher,
  SkipLink,
  ThemeModeToggle,
} from '@career-hub/ui/components';
import type { ThemeMode } from '@career-hub/ui/theme';
import MenuIcon from '@mui/icons-material/Menu';
import SearchIcon from '@mui/icons-material/Search';
import {
  AppBar,
  Box,
  Button,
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
import type { Translation } from '../../types/i18n';
import type { Locale } from '../../types/locale';
import { RouteBreadcrumbs } from '../Breadcrumbs/RouteBreadcrumbs';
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

interface HeaderControlsProps {
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  themeLightLabel: string;
  themeDarkLabel: string;
  locale: Locale;
  languageOptions: ReturnType<typeof createLanguageOptions<Locale>>;
  onLocaleChange: (locale: Locale) => void;
  onOpenPalette: () => void;
  paletteLabel: string;
}

interface AppBarControlsProps extends HeaderControlsProps {
  isMobile: boolean;
  onMenuToggle: () => void;
  menuLabel: string;
}

interface PaletteTriggerButtonProps {
  onOpen: () => void;
  label: string;
}

function PaletteTriggerButton({ onOpen, label }: PaletteTriggerButtonProps) {
  const shortcutHint = /mac/i.test(window.navigator.userAgent)
    ? '⌘K'
    : 'Ctrl K';
  return (
    <Button
      variant="outlined"
      size="small"
      color="inherit"
      onClick={onOpen}
      aria-label={label}
      data-agent-id="button-open-command-palette"
      startIcon={<SearchIcon />}
      sx={{
        color: 'text.secondary',
        borderColor: 'divider',
        textTransform: 'none',
      }}
    >
      <Box
        component="kbd"
        sx={{
          fontFamily: 'inherit',
          fontSize: '0.75rem',
          // Touch devices have no keyboard shortcut to hint at.
          display: { xs: 'none', sm: 'inline' },
        }}
      >
        {shortcutHint}
      </Box>
    </Button>
  );
}

function HeaderControls({
  themeMode,
  onToggleTheme,
  themeLightLabel,
  themeDarkLabel,
  locale,
  languageOptions,
  onLocaleChange,
  onOpenPalette,
  paletteLabel,
}: HeaderControlsProps) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <PaletteTriggerButton onOpen={onOpenPalette} label={paletteLabel} />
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
  ...headerControlsProps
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
            data-agent-id="icon-button-menu-label"
          >
            <MenuIcon />
          </IconButton>
        )}
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          Job Tracker
        </Typography>
        <HeaderControls {...headerControlsProps} />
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
        p: { xs: 2, sm: 3 },
        width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
      }}
    >
      <Toolbar />
      <RouteBreadcrumbs />
      {children}
    </Box>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { pathname } = useLocation();
  const { themeMode, toggleThemeMode, openCommandPalette } = useUIStore();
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
        languageOptions={createLanguageOptions<Locale>([
          { flag: 'us', value: 'en', ariaLabel: nav.switchToEnglish },
          { flag: 'br', value: 'pt-BR', ariaLabel: nav.switchToPortuguese },
        ])}
        onLocaleChange={onLocaleChange}
        onOpenPalette={openCommandPalette}
        paletteLabel={messages.commandPalette.openLabel}
      />
      <Sidebar open={mobileOpen} onClose={handleDrawerToggle} />
      <LayoutMain>{children}</LayoutMain>
    </Box>
  );
}
