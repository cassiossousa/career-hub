import AddIcon from '@mui/icons-material/Add';
import {
  Box,
  Divider,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import { env } from '../../app/env';
import { isMockApiEnabled, setMockApiEnabled } from '../../app/mockApi';
import { getNavItems } from '../../app/routes';
import { useTranslation } from '../../i18n/Provider';
import { useUIStore } from '../../store/uiStore';

export const DRAWER_WIDTH = 240;

function isActivePath(pathname: string, path: string): boolean {
  return path === '/' ? pathname === '/' : pathname.startsWith(path);
}

type NavItems = ReturnType<typeof getNavItems>;

function NavList({
  items,
  pathname,
  onClose,
}: {
  items: NavItems;
  pathname: string;
  onClose: () => void;
}) {
  return (
    <List sx={{ flexGrow: 1 }}>
      {items.map((item) => (
        <ListItem key={item.path} disablePadding>
          <ListItemButton
            component={Link}
            to={item.path}
            selected={isActivePath(pathname, item.path)}
            aria-current={
              isActivePath(pathname, item.path) ? 'page' : undefined
            }
            onClick={onClose}
            data-agent-id="list-item-button"
          >
            <ListItemText primary={item.label} />
          </ListItemButton>
        </ListItem>
      ))}
    </List>
  );
}

function MockDataControls({
  isDev,
  enabled,
  onToggle,
  label,
  onText,
  offText,
}: {
  isDev: boolean;
  enabled: boolean;
  onToggle: () => void;
  label: string;
  onText: string;
  offText: string;
}) {
  if (isDev) {
    return (
      <ListItem disablePadding>
        <ListItemButton
          onClick={onToggle}
          aria-pressed={enabled}
          data-agent-id="list-item-button-2"
        >
          <ListItemText
            primary={label}
            secondary={enabled ? onText : offText}
          />
        </ListItemButton>
      </ListItem>
    );
  }
  if (!enabled) return null;
  return (
    <ListItem disablePadding>
      <ListItemText primary={label} secondary={onText} sx={{ px: 2, py: 1 }} />
    </ListItem>
  );
}

function SidebarFooter({
  addJobLabel,
  onAddJob,
  mockEnabled,
  onToggleMock,
  mockLabel,
  mockOnText,
  mockOffText,
}: {
  addJobLabel: string;
  onAddJob: () => void;
  mockEnabled: boolean;
  onToggleMock: () => void;
  mockLabel: string;
  mockOnText: string;
  mockOffText: string;
}) {
  return (
    <>
      <Divider />
      <List disablePadding>
        <ListItem disablePadding>
          <ListItemButton onClick={onAddJob} data-agent-id="list-item-button-3">
            <ListItemIcon sx={{ minWidth: 40 }}>
              <AddIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={addJobLabel} />
          </ListItemButton>
        </ListItem>
        <MockDataControls
          isDev={env.isDev}
          enabled={mockEnabled}
          onToggle={onToggleMock}
          label={mockLabel}
          onText={mockOnText}
          offText={mockOffText}
        />
      </List>
    </>
  );
}

const DRAWER_PAPER_SX = {
  boxSizing: 'border-box',
  width: DRAWER_WIDTH,
  display: 'flex',
  flexDirection: 'column',
} as const;

function SidebarDrawer({
  isMobile,
  open,
  onClose,
  children,
}: {
  isMobile: boolean;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Drawer
      variant={isMobile ? 'temporary' : 'permanent'}
      open={open}
      onClose={onClose}
      ModalProps={{
        keepMounted: true,
      }}
      sx={{ '& .MuiDrawer-paper': DRAWER_PAPER_SX }}
    >
      <Toolbar />
      {children}
    </Drawer>
  );
}

export function Sidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { pathname } = useLocation();
  const { messages } = useTranslation();
  const navItems = getNavItems(messages.navigation);
  const mockEnabled = isMockApiEnabled(env);
  const { openManualJobForm } = useUIStore();
  const nav = messages.navigation;

  const toggleMockData = () => {
    setMockApiEnabled(!mockEnabled);
    window.location.reload();
  };

  return (
    <Box
      component="nav"
      aria-label={nav.mainNav}
      sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
    >
      <SidebarDrawer isMobile={isMobile} open={open} onClose={onClose}>
        <NavList items={navItems} pathname={pathname} onClose={onClose} />
        <SidebarFooter
          addJobLabel={nav.addJob}
          onAddJob={() => {
            openManualJobForm();
            onClose();
          }}
          mockEnabled={mockEnabled}
          onToggleMock={toggleMockData}
          mockLabel={nav.mockData}
          mockOnText={nav.mockDataOn}
          mockOffText={nav.mockDataOff}
        />
      </SidebarDrawer>
    </Box>
  );
}
