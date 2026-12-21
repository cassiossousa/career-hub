import { ThemeModeToggle } from '@career-hub/ui/components';
import type { ThemeMode } from '@career-hub/ui/theme';
import CloseIcon from '@mui/icons-material/Close';
import MenuIcon from '@mui/icons-material/Menu';
import {
  Box,
  Container,
  IconButton,
  Link as MuiLink,
  Paper,
  Stack,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../app/routePaths';
import { useTranslation } from '../i18n/Provider';
import { LanguageSwitcher } from './LanguageSwitcher';

export interface NavLink {
  to: string;
  label: string;
}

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
        sx={{ marginInlineStart: -1 }}
        data-agent-id="icon-button-toggle-label"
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

export function NavMenuSection({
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

export function NavbarActions({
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

export function MobileNavMenu({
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
              data-agent-id={`mui-link-${link.to}`}
            >
              {link.label}
            </MuiLink>
          ))}
        </Stack>
      </Container>
    </Paper>
  );
}
