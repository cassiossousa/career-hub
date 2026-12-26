import ArticleIcon from '@mui/icons-material/Article';
import AssignmentIcon from '@mui/icons-material/Assignment';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import DashboardIcon from '@mui/icons-material/Dashboard';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import PsychologyIcon from '@mui/icons-material/Psychology';
import SendIcon from '@mui/icons-material/Send';
import SettingsIcon from '@mui/icons-material/Settings';
import WorkIcon from '@mui/icons-material/Work';
import type { SvgIconProps } from '@mui/material';
import { type ComponentType, lazy } from 'react';
import { redirect } from 'react-router-dom';
import type { Translation } from '../types/i18n';
import { routePaths } from './routePaths';

export const NAV_GROUPS = [
  'overview',
  'pipeline',
  'content',
  'system',
] as const;

export type NavGroupId = (typeof NAV_GROUPS)[number];

type NavIcon = ComponentType<SvgIconProps>;

const Dashboard = lazy(() =>
  import('../features/dashboard/Dashboard').then((m) => ({
    default: m.Dashboard,
  })),
);
const JobList = lazy(() =>
  import('../features/jobs/JobList').then((m) => ({ default: m.JobList })),
);
const JobDetail = lazy(() =>
  import('../features/jobs/JobDetail').then((m) => ({ default: m.JobDetail })),
);
const ApplicationList = lazy(() =>
  import('../features/applications/ApplicationList').then((m) => ({
    default: m.ApplicationList,
  })),
);
const PortfolioEditor = lazy(() =>
  import('../features/portfolio/PortfolioEditor').then((m) => ({
    default: m.PortfolioEditor,
  })),
);
const ApplicationHub = lazy(() =>
  import('../features/applications/ApplicationHub').then((m) => ({
    default: m.ApplicationHub,
  })),
);
const SkillsEditor = lazy(() =>
  import('../features/skills/SkillsEditor').then((m) => ({
    default: m.SkillsEditor,
  })),
);
const FactsEditor = lazy(() =>
  import('../features/facts/FactsEditor').then((m) => ({
    default: m.FactsEditor,
  })),
);
const ApplyQueue = lazy(() =>
  import('../features/apply/ApplyQueue').then((m) => ({
    default: m.ApplyQueue,
  })),
);
const ApplyRunReview = lazy(() =>
  import('../features/apply/ApplyRunReview').then((m) => ({
    default: m.ApplyRunReview,
  })),
);
const SettingsEditor = lazy(() =>
  import('../features/settings/SettingsEditor').then((m) => ({
    default: m.SettingsEditor,
  })),
);
const IngestionDashboard = lazy(() =>
  import('../features/ingestion/IngestionDashboard').then((m) => ({
    default: m.IngestionDashboard,
  })),
);

interface AppRouteBase {
  path: string;
  Component: ComponentType;
}

export type AppRoute = AppRouteBase &
  (
    | {
        navLabel: (nav: Translation['navigation']) => string;
        navGroup: NavGroupId;
        navIcon: NavIcon;
      }
    | { navLabel?: undefined; navGroup?: undefined; navIcon?: undefined }
  );

export const appRoutes: AppRoute[] = [
  {
    path: routePaths.dashboard,
    Component: Dashboard,
    navLabel: (nav) => nav.dashboard,
    navGroup: 'overview',
    navIcon: DashboardIcon,
  },
  {
    path: routePaths.jobs,
    Component: JobList,
    navLabel: (nav) => nav.jobs,
    navGroup: 'pipeline',
    navIcon: WorkIcon,
  },
  { path: routePaths.jobDetail(':id'), Component: JobDetail },
  { path: routePaths.applicationDetail(':id'), Component: ApplicationHub },
  {
    path: routePaths.applications,
    Component: ApplicationList,
    navLabel: (nav) => nav.applications,
    navGroup: 'pipeline',
    navIcon: AssignmentIcon,
  },
  {
    path: routePaths.portfolio,
    Component: PortfolioEditor,
    navLabel: (nav) => nav.portfolio,
    navGroup: 'content',
    navIcon: ArticleIcon,
  },
  {
    path: routePaths.skills,
    Component: SkillsEditor,
    navLabel: (nav) => nav.skills,
    navGroup: 'content',
    navIcon: PsychologyIcon,
  },
  {
    path: routePaths.facts,
    Component: FactsEditor,
    navLabel: (nav) => nav.facts,
    navGroup: 'content',
    navIcon: FactCheckIcon,
  },
  {
    path: routePaths.apply,
    Component: ApplyQueue,
    navLabel: (nav) => nav.apply,
    navGroup: 'pipeline',
    navIcon: SendIcon,
  },
  { path: routePaths.applyRun(':id'), Component: ApplyRunReview },
  {
    path: routePaths.settings,
    Component: SettingsEditor,
    navLabel: (nav) => nav.settings,
    navGroup: 'system',
    navIcon: SettingsIcon,
  },
  {
    path: routePaths.ingestion,
    Component: IngestionDashboard,
    navLabel: (nav) => nav.ingestion,
    navGroup: 'system',
    navIcon: CloudDownloadIcon,
  },
];

export interface NavItem {
  path: string;
  label: string;
  group: NavGroupId;
  icon: NavIcon;
}

interface LegacyRedirect {
  path: string;
  to: (params: Record<string, string | undefined>) => string;
}

export const legacyRedirects: readonly LegacyRedirect[] = [
  {
    path: '/apply/:id',
    to: (params) => routePaths.applyRun(params.id ?? ''),
  },
];

export function legacyRedirectRoute(redirectEntry: LegacyRedirect) {
  return {
    path: redirectEntry.path,
    loader: ({ params }: { params: Record<string, string | undefined> }) =>
      redirect(redirectEntry.to(params)),
  };
}

export function getNavItems(nav: Translation['navigation']): NavItem[] {
  return appRoutes.flatMap((route) =>
    route.navLabel === undefined
      ? []
      : [
          {
            path: route.path,
            label: route.navLabel(nav),
            group: route.navGroup,
            icon: route.navIcon,
          },
        ],
  );
}
