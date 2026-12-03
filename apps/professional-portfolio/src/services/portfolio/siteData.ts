import { useSyncExternalStore } from 'react';

import { apiBaseUrl } from '../../app/env';
import snapshotEn from '../../data/portfolio.snapshot.en.json';
import snapshotPtBr from '../../data/portfolio.snapshot.pt-BR.json';
import { LOCALES, type Locale } from '../../types/i18n';
import type {
  GithubProject,
  PortfolioSitePayload,
  SiteDocument,
  SiteExperienceEntry,
} from '../../types/portfolioSite';

type PortfolioSiteDataSource = 'api' | 'snapshot' | 'mixed';

export interface PortfolioSiteDataState {
  /** 'loading' only while the API refresh is in flight - snapshot content
   *  is already populated, so consumers never gate rendering on it. */
  status: 'loading' | 'ready';
  /** Which upstream served each section: both api, both snapshot, or mixed. */
  source: PortfolioSiteDataSource;
  /** Snapshot `generatedAt` - set only when snapshot data is being served. */
  asOf: string | null;
  /** Site document resolved for the requested locale (locale → en → first).
   *  Never null: the committed snapshot is the guaranteed baseline. */
  document: SiteDocument;
  projects: GithubProject[];
}

const states = new Map<string, PortfolioSiteDataState>();
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function stringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** Maps each array item through `normalize`, dropping items that return
 *  null. Non-array input yields an empty list. */
function normalizeList<T>(
  value: unknown,
  normalize: (item: unknown) => T | null,
): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const normalized = normalize(item);
    return normalized === null ? [] : [normalized];
  });
}

type SiteLink = SiteDocument['basics']['links'][number];
type SiteBullet = SiteExperienceEntry['bullets'][number];
type SiteLanguage = SiteDocument['languages'][number];

function normalizeLink(value: unknown): SiteLink | null {
  if (!isRecord(value) || typeof value.url !== 'string') return null;
  return {
    kind: optionalString(value.kind) ?? 'other',
    url: value.url,
    label: optionalString(value.label),
  };
}

function normalizeBasicsLinks(value: unknown): SiteLink[] {
  return normalizeList(value, normalizeLink);
}

function normalizeBasics(value: unknown): SiteDocument['basics'] | null {
  if (!isRecord(value) || typeof value.fullName !== 'string') return null;
  return {
    fullName: value.fullName,
    headline: optionalString(value.headline),
    subtitle: optionalString(value.subtitle),
    location: optionalString(value.location),
    links: normalizeBasicsLinks(value.links),
  };
}

function normalizeBullet(value: unknown): SiteBullet | null {
  if (!isRecord(value) || typeof value.text !== 'string') return null;
  return { text: value.text, skills: stringArray(value.skills) };
}

function normalizeExperienceEntry(value: unknown): SiteExperienceEntry | null {
  if (
    !isRecord(value) ||
    typeof value.company !== 'string' ||
    typeof value.role !== 'string' ||
    typeof value.start !== 'string'
  ) {
    return null;
  }
  return {
    company: value.company,
    role: value.role,
    location: optionalString(value.location),
    start: value.start,
    end: optionalString(value.end),
    present: value.present === true || undefined,
    bullets: normalizeList(value.bullets, normalizeBullet),
  };
}

function normalizeLanguage(value: unknown): SiteLanguage | null {
  if (
    !isRecord(value) ||
    typeof value.name !== 'string' ||
    typeof value.proficiencyLabel !== 'string'
  ) {
    return null;
  }
  return {
    language: stringOrEmpty(value.language),
    proficiency: stringOrEmpty(value.proficiency),
    name: value.name,
    proficiencyLabel: value.proficiencyLabel,
  };
}

function normalizeSiteDocument(value: unknown): SiteDocument | null {
  if (!isRecord(value)) return null;
  const basics = normalizeBasics(value.basics);
  if (basics === null) return null;

  return {
    basics,
    summary: stringOrEmpty(value.summary),
    summarySkills: stringArray(value.summarySkills),
    experience: normalizeList(value.experience, normalizeExperienceEntry),
    skillGroups: [],
    languages: normalizeList(value.languages, normalizeLanguage),
  };
}

function normalizeSitePayload(value: unknown): PortfolioSitePayload | null {
  if (!isRecord(value) || !isRecord(value.documents)) return null;
  const documents: Record<string, SiteDocument> = {};
  for (const [locale, doc] of Object.entries(value.documents)) {
    const normalized = normalizeSiteDocument(doc);
    if (normalized !== null) documents[locale] = normalized;
  }
  return Object.keys(documents).length > 0 ? { documents } : null;
}

function normalizeGithubProject(value: unknown): GithubProject | null {
  if (
    !isRecord(value) ||
    typeof value.slug !== 'string' ||
    typeof value.title !== 'string' ||
    typeof value.repoUrl !== 'string'
  ) {
    return null;
  }
  return {
    slug: value.slug,
    title: value.title,
    description: stringOrEmpty(value.description),
    repoUrl: value.repoUrl,
    demoUrl: optionalString(value.demoUrl),
    stars: typeof value.stars === 'number' ? value.stars : undefined,
    technologies: stringArray(value.technologies),
    summary: stringArray(value.summary),
    highlights: stringArray(value.highlights),
    topics: stringArray(value.topics),
    category: optionalString(value.category),
    featured: value.featured === true,
  };
}

function normalizeProjectsPayload(value: unknown): GithubProject[] | null {
  if (!isRecord(value) || !Array.isArray(value.projects)) return null;
  return value.projects.flatMap((project) => {
    const normalized = normalizeGithubProject(project);
    return normalized === null ? [] : [normalized];
  });
}

// Committed per-locale snapshots (`{locale, document, projects}`) are the
// fallback when the API is unreachable; `projects` is identical across
// locales, so any file's copy serves every locale.
const SNAPSHOT_FILES: Record<Locale, unknown> = {
  en: snapshotEn,
  'pt-BR': snapshotPtBr,
};

// All per-locale files are written in one export run, so they share a
// `generatedAt`; the en file is as good a source as any.
const SNAPSHOT_AS_OF =
  (SNAPSHOT_FILES.en as { generatedAt?: string }).generatedAt ?? null;

const snapshotDocuments = normalizeSitePayload({
  documents: Object.fromEntries(
    LOCALES.map((locale) => [
      locale,
      (SNAPSHOT_FILES[locale] as { document?: unknown }).document,
    ]),
  ),
});
const snapshotProjects = normalizeProjectsPayload(SNAPSHOT_FILES.en);

// Last-resort shape so `document` stays non-null even if every payload
// fails normalization - the snapshot gate (`--check`) makes this unreachable
// in practice, but the type must never admit "no content".
const EMPTY_SITE_DOCUMENT: SiteDocument = {
  basics: { fullName: '', links: [] },
  summary: '',
  summarySkills: [],
  experience: [],
  skillGroups: [],
  languages: [],
};

function resolveDocument(
  payload: PortfolioSitePayload | null,
  locale: string,
): SiteDocument {
  const documents = payload?.documents;
  if (documents === undefined) return EMPTY_SITE_DOCUMENT;
  const fallback = Object.values(documents)[0];
  return documents[locale] ?? documents.en ?? fallback ?? EMPTY_SITE_DOCUMENT;
}

interface GithubProjectsResponse {
  projects: GithubProject[];
}

function normalizeGithubProjectsResponse(
  value: unknown,
): GithubProjectsResponse | null {
  const projects = normalizeProjectsPayload(value);
  return projects === null ? null : { projects };
}

async function fetchSection<T>(
  route: string,
  normalize: (value: unknown) => T | null,
): Promise<T | null> {
  try {
    const response = await fetch(`${apiBaseUrl}${route}`);
    if (!response.ok) return null;
    return normalize(await response.json());
  } catch {
    return null;
  }
}

function sectionSource(servedByApi: boolean): PortfolioSiteDataSource {
  return servedByApi ? 'api' : 'snapshot';
}

function combinedSource(
  docFromApi: boolean,
  projectsFromApi: boolean,
): PortfolioSiteDataSource {
  const docSource = sectionSource(docFromApi);
  const projectSource = sectionSource(projectsFromApi);
  return docSource === projectSource ? docSource : 'mixed';
}

function apiProjectsOrSnapshot(
  apiProjects: GithubProjectsResponse | null,
): GithubProject[] {
  return apiProjects?.projects ?? snapshotProjects ?? [];
}

function publishReadyStates(
  site: PortfolioSitePayload | null,
  projects: GithubProject[],
  source: PortfolioSiteDataSource,
  asOf: string | null,
): void {
  for (const locale of LOCALES) {
    states.set(locale, {
      status: 'ready',
      source,
      asOf,
      document: resolveDocument(site, locale),
      projects,
    });
  }

  inflight = null;
  for (const listener of listeners) listener();
}

async function refreshFromApi(): Promise<void> {
  const [apiSite, apiProjects] = await Promise.all([
    fetchSection('/api/portfolio/site', normalizeSitePayload),
    fetchSection('/api/github/projects', normalizeGithubProjectsResponse),
  ]);

  const source = combinedSource(apiSite !== null, apiProjects !== null);
  publishReadyStates(
    apiSite ?? snapshotDocuments,
    apiProjectsOrSnapshot(apiProjects),
    source,
    source === 'api' ? null : SNAPSHOT_AS_OF,
  );
}

async function load(): Promise<void> {
  if (inflight !== null) return inflight;

  inflight = refreshFromApi();
  return inflight;
}

function subscribe(locale: string, onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  if (!states.has(locale) && inflight === null) {
    void load();
  }
  return () => {
    listeners.delete(onStoreChange);
  };
}

// getSnapshot must return a stable reference - build the fallback state
// once per locale instead of allocating on every call.
const snapshotStates = new Map<string, PortfolioSiteDataState>();

function snapshotState(locale: string): PortfolioSiteDataState {
  let state = snapshotStates.get(locale);
  if (state === undefined) {
    state = {
      status: 'loading',
      source: 'snapshot',
      asOf: SNAPSHOT_AS_OF,
      document: resolveDocument(snapshotDocuments, locale),
      projects: snapshotProjects ?? [],
    };
    snapshotStates.set(locale, state);
  }
  return state;
}

function getSnapshot(locale: string): PortfolioSiteDataState {
  // The committed snapshot is the synchronous baseline - content is never
  // unavailable; the API load only upgrades `source`/`asOf` when it lands.
  return states.get(locale) ?? snapshotState(locale);
}

/** Portfolio site content: API first, committed snapshot per section. */
export function usePortfolioSiteData(locale: Locale): PortfolioSiteDataState {
  return useSyncExternalStore(
    (onStoreChange) => subscribe(locale, onStoreChange),
    () => getSnapshot(locale),
  );
}

/** Test hook: drop cached state so specs start clean. */
export function resetPortfolioSiteDataCache(): void {
  states.clear();
  inflight = null;
}
