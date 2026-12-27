import { Breadcrumbs, Link, Typography } from '@mui/material';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { getNavItems, type NavItem } from '../../app/routes';
import { useTranslation } from '../../i18n/Provider';
import { useApplication } from '../../services/api/applications';
import { useApplyRun } from '../../services/api/applyRuns';
import { useJob } from '../../services/api/jobs';
import type { Application } from '../../services/types/application';
import type { ApplyRun } from '../../services/types/applyRun';
import type { Job } from '../../services/types/job';
import type { Translation } from '../../types/i18n';

type DetailKind = 'job' | 'application' | 'run';

interface DetailRef {
  kind: DetailKind;
  id: number;
}

interface DetailIds {
  job: number;
  application: number;
  run: number;
}

const DETAIL_PATTERNS: ReadonlyArray<{
  kind: DetailKind;
  pattern: RegExp;
}> = [
  { kind: 'job', pattern: /^\/jobs\/([^/]+)/ },
  { kind: 'application', pattern: /^\/applications\/([^/]+)/ },
  { kind: 'run', pattern: /^\/apply-runs\/([^/]+)/ },
];

function detailRefFor(pathname: string): DetailRef | null {
  for (const { kind, pattern } of DETAIL_PATTERNS) {
    const match = pattern.exec(pathname);
    if (match === null) continue;
    const id = Number(match[1]);
    return Number.isNaN(id) ? null : { kind, id };
  }
  return null;
}

function idForKind(ref: DetailRef | null, kind: DetailKind): number {
  return ref !== null && ref.kind === kind ? ref.id : -1;
}

function detailIdsFor(pathname: string): DetailIds {
  const ref = detailRefFor(pathname);
  return {
    job: idForKind(ref, 'job'),
    application: idForKind(ref, 'application'),
    run: idForKind(ref, 'run'),
  };
}

function isActivePath(pathname: string, path: string): boolean {
  return path === '/' ? pathname === '/' : pathname.startsWith(path);
}

function sectionFor(
  pathname: string,
  items: readonly NavItem[],
): NavItem | undefined {
  return items
    .filter((item) => isActivePath(pathname, item.path))
    .toSorted((a, b) => b.path.length - a.path.length)[0];
}

function relatedJobIdOf(
  application: Application | undefined,
  run: ApplyRun | undefined,
): number | null {
  if (application !== undefined) return application.jobId;
  if (run !== undefined) return run.jobId;
  return null;
}

function titleOf(job: Job | undefined): string | null {
  return job === undefined ? null : job.title;
}

interface DetailQueryData {
  job: Job | undefined;
  relatedJob: Job | undefined;
  hasApplicationOrRun: boolean;
}

function useDetailQueries(ids: DetailIds): DetailQueryData {
  const jobQuery = useJob(ids.job, { enabled: ids.job >= 0 });
  const applicationQuery = useApplication(ids.application, {
    enabled: ids.application >= 0,
  });
  const runQuery = useApplyRun(ids.run, { enabled: ids.run >= 0 });
  const relatedJobId = relatedJobIdOf(applicationQuery.data, runQuery.data);
  const relatedJobQuery = useJob(relatedJobId ?? 0, {
    enabled: relatedJobId !== null,
  });
  return {
    job: jobQuery.data,
    relatedJob: relatedJobQuery.data,
    hasApplicationOrRun: ids.application >= 0 || ids.run >= 0,
  };
}

function pickEntityTitle(ids: DetailIds, data: DetailQueryData): string | null {
  if (ids.job >= 0) return titleOf(data.job);
  if (!data.hasApplicationOrRun) return null;
  return titleOf(data.relatedJob);
}

function useEntityTitle(pathname: string): string | null {
  const ids = detailIdsFor(pathname);
  return pickEntityTitle(ids, useDetailQueries(ids));
}

export function RouteBreadcrumbs() {
  const { pathname } = useLocation();
  const { messages } = useTranslation();
  const nav: Translation['navigation'] = messages.navigation;
  const section = sectionFor(pathname, getNavItems(nav));
  const entityTitle = useEntityTitle(pathname);

  if (section === undefined || pathname === section.path) return null;

  return (
    <Breadcrumbs
      aria-label={nav.breadcrumbs}
      sx={{ mb: 1, '& li': { minWidth: 0 } }}
    >
      <Link
        component={RouterLink}
        to={section.path}
        underline="hover"
        color="text.secondary"
        variant="body2"
      >
        {section.label}
      </Link>
      <Typography
        variant="body2"
        color="text.primary"
        aria-current="page"
        noWrap
        sx={{ display: 'block', maxWidth: '100%' }}
      >
        {entityTitle ?? '…'}
      </Typography>
    </Breadcrumbs>
  );
}
