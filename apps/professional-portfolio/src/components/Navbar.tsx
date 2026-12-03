import { ThemeModeToggle } from '@career-hub/ui/components';
import type { ThemeMode } from '@career-hub/ui/theme';
import CloseIcon from '@mui/icons-material/Close';
import MenuIcon from '@mui/icons-material/Menu';
import {
  AppBar,
  Box,
  Container,
  IconButton,
  Link as MuiLink,
  Paper,
  Stack,
  Toolbar,
} from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { navigationItems, routePaths } from '../app/routePaths';
import { useTranslation } from '../i18n/Provider';
import LanguageSwitcher from './LanguageSwitcher';

interface NavbarProps {
  themeMode?: ThemeMode;
  onToggleTheme?: () => void;
}

interface NavLink {
  to: string;
  label: string;
}

const APPBAR_SX = {
  gridColumn: '1 / -1',
  height: 80,
  borderBottom: 1,
  borderColor: 'divider',
  '@media print': { display: 'none' },
} as const;

const NAV_ROW_SX = {
  alignItems: 'center',
  justifyContent: 'space-between',
} as const;

function MobileNavHeader({
  open,
  name,
  toggleLabel,
  onToggle,
}: {
  open: boolean;
  name: string;
  toggleLabel: string;
  onToggle: () => void;
}) {
  return (
    <Box
      sx={{
        display: { xs: 'flex', md: 'none' },
        alignItems: 'center',
        gap: 1,
      }}
    >
      <IconButton
        onClick={onToggle}
        aria-label={toggleLabel}
        aria-expanded={open}
        sx={{ ml: -1 }}
      >
        {open ? <CloseIcon /> : <MenuIcon />}
      </IconButton>
      <MuiLink
        component={RouterLink}
        to={routePaths.home}
        underline="none"
        noWrap
        sx={{
          maxWidth: '45vw',
          fontWeight: 600,
          color: 'text.primary',
        }}
      >
        {name}
      </MuiLink>
    </Box>
  );
}

function DesktopNavLinks({ links }: { links: NavLink[] }) {
  return (
    <Box
      sx={{
        display: { xs: 'none', md: 'flex' },
        gap: 3,
      }}
    >
      {links.map((link) => (
        <MuiLink
          key={link.to}
          component={RouterLink}
          to={link.to}
          underline="hover"
          sx={{ color: 'text.secondary' }}
        >
          {link.label}
        </MuiLink>
      ))}
    </Box>
  );
}

function NavMenuSection({
  links,
  open,
  name,
  toggleLabel,
  onToggle,
}: {
  links: NavLink[];
  open: boolean;
  name: string;
  toggleLabel: string;
  onToggle: () => void;
}) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center' }}>
      <MobileNavHeader
        open={open}
        name={name}
        toggleLabel={toggleLabel}
        onToggle={onToggle}
      />
      <DesktopNavLinks links={links} />
    </Stack>
  );
}

function NavbarActions({
  themeMode,
  onToggleTheme,
}: {
  themeMode: ThemeMode | undefined;
  onToggleTheme: (() => void) | undefined;
}) {
  const { messages: t } = useTranslation();

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      {themeMode !== undefined && onToggleTheme !== undefined && (
        <ThemeModeToggle
          mode={themeMode}
          onToggle={onToggleTheme}
          ariaLabel={
            themeMode === 'dark'
              ? t.navigation.switchToLightMode
              : t.navigation.switchToDarkMode
          }
        />
      )}
      <LanguageSwitcher />
    </Stack>
  );
}

function MobileNavMenu({
  links,
  onNavigate,
}: {
  links: NavLink[];
  onNavigate: () => void;
}) {
  return (
    <Paper square elevation={4} sx={{ display: { xs: 'block', md: 'none' } }}>
      <Container maxWidth="md" sx={{ py: 2 }}>
        <Stack spacing={2}>
          {links.map((link) => (
            <MuiLink
              key={link.to}
              component={RouterLink}
              to={link.to}
              underline="hover"
              onClick={onNavigate}
              sx={{ color: 'text.primary' }}
            >
              {link.label}
            </MuiLink>
          ))}
        </Stack>
      </Container>
    </Paper>
  );
}

export default function Navbar({ themeMode, onToggleTheme }: NavbarProps) {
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
      <Toolbar disableGutters sx={{ minHeight: '80px !important' }}>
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
