import { routePaths } from '../../app/routePaths';

export const PALETTE_GROUP_ORDER = [
  'pages',
  'actions',
  'jobs',
  'applications',
] as const;

export type PaletteGroupId = (typeof PALETTE_GROUP_ORDER)[number];

export type PaletteActionId = 'addJob' | 'toggleTheme';

export type PaletteTarget =
  | { type: 'navigate'; path: string }
  | { type: 'action'; action: PaletteActionId };

export interface PaletteEntry {
  id: string;
  group: PaletteGroupId;
  label: string;
  detail: string | null;
  searchText: string;
  target: PaletteTarget;
}

export interface PalettePageSource {
  path: string;
  label: string;
}

export interface PaletteActionSource {
  id: PaletteActionId;
  label: string;
}

export interface PaletteJobSource {
  id: number;
  title: string;
  company: string;
  location: string;
  area: string;
}

export interface PaletteApplicationSource {
  id: number;
  title: string;
  company: string | null;
  statusLabel: string;
}

export interface PaletteSources {
  pages: readonly PalettePageSource[];
  actions: readonly PaletteActionSource[];
  jobs: readonly PaletteJobSource[];
  applications: readonly PaletteApplicationSource[];
}

export interface PaletteGroup {
  id: PaletteGroupId;
  entries: PaletteEntry[];
}

export const PALETTE_GROUP_LIMIT = 6;

function joinText(parts: ReadonlyArray<string | null>): string {
  return parts
    .filter((part): part is string => part !== null && part.trim() !== '')
    .join(' ')
    .toLowerCase();
}

function detailOf(parts: ReadonlyArray<string | null>): string | null {
  const joined = parts
    .filter((part): part is string => part !== null && part.trim() !== '')
    .join(' · ');
  return joined === '' ? null : joined;
}

function pageEntry(page: PalettePageSource): PaletteEntry {
  return {
    id: `page:${page.path}`,
    group: 'pages',
    label: page.label,
    detail: page.path === '/' ? null : page.path,
    searchText: joinText([page.label, page.path]),
    target: { type: 'navigate', path: page.path },
  };
}

function actionEntry(action: PaletteActionSource): PaletteEntry {
  return {
    id: `action:${action.id}`,
    group: 'actions',
    label: action.label,
    detail: null,
    searchText: action.label.toLowerCase(),
    target: { type: 'action', action: action.id },
  };
}

function jobEntry(job: PaletteJobSource): PaletteEntry {
  return {
    id: `job:${job.id}`,
    group: 'jobs',
    label: job.title,
    detail: detailOf([job.company, job.location]),
    searchText: joinText([job.title, job.company, job.location, job.area]),
    target: {
      type: 'navigate',
      path: routePaths.jobDetail(String(job.id)),
    },
  };
}

function applicationEntry(app: PaletteApplicationSource): PaletteEntry {
  return {
    id: `application:${app.id}`,
    group: 'applications',
    label: app.title,
    detail: detailOf([app.company, app.statusLabel]),
    searchText: joinText([app.title, app.company, app.statusLabel]),
    target: {
      type: 'navigate',
      path: routePaths.applicationDetail(String(app.id)),
    },
  };
}

export function buildPaletteEntries(sources: PaletteSources): PaletteEntry[] {
  return [
    ...sources.pages.map(pageEntry),
    ...sources.actions.map(actionEntry),
    ...sources.jobs.map(jobEntry),
    ...sources.applications.map(applicationEntry),
  ];
}

function isCommandEntry(entry: PaletteEntry): boolean {
  return entry.group === 'pages' || entry.group === 'actions';
}

function isEntryVisible(entry: PaletteEntry, query: string): boolean {
  return query === ''
    ? isCommandEntry(entry)
    : entry.searchText.includes(query);
}

function pushEntry(
  byGroup: Map<PaletteGroupId, PaletteEntry[]>,
  entry: PaletteEntry,
  cap: number,
): void {
  const list = byGroup.get(entry.group) ?? [];
  if (list.length >= cap) return;
  list.push(entry);
  byGroup.set(entry.group, list);
}

function toPaletteGroup(
  id: PaletteGroupId,
  byGroup: Map<PaletteGroupId, PaletteEntry[]>,
): PaletteGroup[] {
  const groupEntries = byGroup.get(id);
  return groupEntries === undefined || groupEntries.length === 0
    ? []
    : [{ id, entries: groupEntries }];
}

export function filterPaletteEntries(
  entries: readonly PaletteEntry[],
  rawQuery: string,
  limitPerGroup = PALETTE_GROUP_LIMIT,
): PaletteGroup[] {
  const query = rawQuery.trim().toLowerCase();
  const cap = query === '' ? Number.MAX_SAFE_INTEGER : limitPerGroup;
  const byGroup = new Map<PaletteGroupId, PaletteEntry[]>();
  for (const entry of entries) {
    if (isEntryVisible(entry, query)) pushEntry(byGroup, entry, cap);
  }
  return PALETTE_GROUP_ORDER.flatMap((id) => toPaletteGroup(id, byGroup));
}

export function moveActiveIndex(
  current: number,
  count: number,
  delta: number,
): number {
  if (count <= 0) return 0;
  return (((current + delta) % count) + count) % count;
}
