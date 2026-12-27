import AddIcon from '@mui/icons-material/Add';
import PersonIcon from '@mui/icons-material/Person';
import {
  Avatar,
  Box,
  Divider,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Fragment, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSession } from '../../app/auth';
import { env } from '../../app/env';
import { isMockApiEnabled, setMockApiEnabled } from '../../app/mockApi';
import { getNavItems, NAV_GROUPS, type NavGroupId } from '../../app/routes';
import { useTranslation } from '../../i18n/Provider';
import { useUIStore } from '../../store/uiStore';
import type { Translation } from '../../types/i18n';

export const DRAWER_WIDTH = 240;

function isActivePath(pathname: string, path: string): boolean {
  return path === '/' ? pathname === '/' : pathname.startsWith(path);
}

type NavItems = ReturnType<typeof getNavItems>;
type GroupLabels = Translation['navigation']['groups'];

interface NavGroup {
  id: NavGroupId;
  label: string;
  items: NavItems;
}

function groupNavItems(items: NavItems, labels: GroupLabels): NavGroup[] {
  return NAV_GROUPS.map((id) => ({
    id,
    label: labels[id],
    items: items.filter((item) => item.group === id),
  })).filter((group) => group.items.length > 0);
}

interface NavGroupBlockProps {
  group: NavGroup;
  pathname: string;
  onClose: () => void;
}

function NavGroupBlock({ group, pathname, onClose }: NavGroupBlockProps) {
  return (
    <Fragment>
      <ListSubheader
        disableSticky
        sx={{
          bgcolor: 'transparent',
          lineHeight: '28px',
          fontSize: '0.7rem',
          fontWeight: 600,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
        }}
      >
        {group.label}
      </ListSubheader>
      {group.items.map((item) => (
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
            <ListItemIcon sx={{ minWidth: 40 }}>
              <item.icon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        </ListItem>
      ))}
    </Fragment>
  );
}

function NavList({
  items,
  groupLabels,
  pathname,
  onClose,
}: {
  items: NavItems;
  groupLabels: GroupLabels;
  pathname: string;
  onClose: () => void;
}) {
  return (
    <List sx={{ flexGrow: 1 }}>
      {groupNavItems(items, groupLabels).map((group) => (
        <NavGroupBlock
          key={group.id}
          group={group}
          pathname={pathname}
          onClose={onClose}
        />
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

interface UserMenuLabels {
  account: string;
  signOut: string;
  demoModeNote: string;
}

function AccountMenu({
  anchorEl,
  onClose,
  labels,
}: {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  labels: UserMenuLabels;
}) {
  return (
    <Menu anchorEl={anchorEl} open={anchorEl !== null} onClose={onClose}>
      <MenuItem disabled>{labels.account}</MenuItem>
      <MenuItem disabled>{labels.signOut}</MenuItem>
      <Box
        component="li"
        hidden={env.dataMode !== 'demo'}
        sx={{ px: 2, pb: 1 }}
      >
        <Typography variant="caption" color="text.secondary">
          {labels.demoModeNote}
        </Typography>
      </Box>
    </Menu>
  );
}

function SidebarUserRow({
  guestLabel,
  labels,
}: {
  guestLabel: string;
  labels: UserMenuLabels;
}) {
  const session = useSession();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const displayName = session?.displayName ?? guestLabel;
  const closeMenu = () => {
    setAnchorEl(null);
  };

  return (
    <>
      <Divider />
      <List disablePadding>
        <ListItem disablePadding>
          <ListItemButton
            onClick={(event) => {
              setAnchorEl(event.currentTarget);
            }}
            aria-haspopup="menu"
            aria-expanded={anchorEl !== null}
            data-agent-id="button-user-menu"
            sx={{ px: 1, py: 1.5 }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>
              <Avatar sx={{ width: 32, height: 32, fontSize: '1rem' }}>
                <PersonIcon fontSize="small" />
              </Avatar>
            </ListItemIcon>
            <ListItemText
              primary={displayName}
              slotProps={{ primary: { variant: 'body2' } }}
            />
          </ListItemButton>
        </ListItem>
      </List>
      <AccountMenu anchorEl={anchorEl} onClose={closeMenu} labels={labels} />
    </>
  );
}

interface SidebarFooterProps {
  addJobLabel: string;
  onAddJob: () => void;
  mockEnabled: boolean;
  onToggleMock: () => void;
  mockLabel: string;
  mockOnText: string;
  mockOffText: string;
  guestLabel: string;
  userMenuLabels: UserMenuLabels;
}

function SidebarFooterList({
  addJobLabel,
  onAddJob,
  mockEnabled,
  onToggleMock,
  mockLabel,
  mockOnText,
  mockOffText,
}: Omit<SidebarFooterProps, 'guestLabel' | 'userMenuLabels'>) {
  return (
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
  );
}

function SidebarFooter(props: SidebarFooterProps) {
  return (
    <>
      <Divider />
      <SidebarFooterList {...props} />
      <SidebarUserRow
        guestLabel={props.guestLabel}
        labels={props.userMenuLabels}
      />
    </>
  );
}

function SidebarActions({ onClose }: { onClose: () => void }) {
  const { messages } = useTranslation();
  const nav = messages.navigation;
  const mockEnabled = isMockApiEnabled(env);
  const { openManualJobForm } = useUIStore();

  return (
    <SidebarFooter
      addJobLabel={nav.addJob}
      onAddJob={() => {
        openManualJobForm();
        onClose();
      }}
      mockEnabled={mockEnabled}
      onToggleMock={() => {
        setMockApiEnabled(!mockEnabled);
        window.location.reload();
      }}
      mockLabel={nav.mockData}
      mockOnText={nav.mockDataOn}
      mockOffText={nav.mockDataOff}
      guestLabel={nav.guestUser}
      userMenuLabels={{
        account: nav.account,
        signOut: nav.signOut,
        demoModeNote: nav.demoModeNote,
      }}
    />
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

  return (
    <Box
      component="nav"
      aria-label={messages.navigation.mainNav}
      sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
    >
      <SidebarDrawer isMobile={isMobile} open={open} onClose={onClose}>
        <NavList
          items={navItems}
          groupLabels={messages.navigation.groups}
          pathname={pathname}
          onClose={onClose}
        />
        <SidebarActions onClose={onClose} />
      </SidebarDrawer>
    </Box>
  );
}
