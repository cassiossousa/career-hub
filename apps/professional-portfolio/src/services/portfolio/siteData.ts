import { resolveContentTokens } from '@career-hub/ui/content-tokens';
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

type PortfolioSiteDataSource = 'api' | 'snapshot';

export interface PortfolioSiteDataState {
  /** 'loading' only while the API refresh is in flight - snapshot content
   *  is already populated, so consumers never gate rendering on it. */
  status: 'loading' | 'ready';
  /** Which upstream served the content: api or snapshot. */
  source: PortfolioSiteDataSource;
  /** Snapshot `generatedAt` - set only when snapshot data is being served. */
  asOf: string | null;
  /** Site document resolved for the requested locale (locale -> en -> first).
   *  Never null: the committed snapshot is the guaranteed baseline. */
  document: SiteDocument;
  projects: GithubProject[];
}

const states = new Map<string, PortfolioSiteDataState>();
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

// Committed per-locale snapshots (`{locale, generatedAt, document,
// projects}`) are the fallback when the API is unreachable; each file
// carries its own locale's GitHub projects.
const SNAPSHOT_FILES = {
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

// Per-locale snapshot projects, resolved with the same locale -> en ->
// first fallback the API map uses.
const snapshotProjectsByLocale = Object.fromEntries(
  LOCALES.map((locale) => [
    locale,
    normalizeGithubProjectList(
      (SNAPSHOT_FILES[locale] as { projects?: unknown }).projects,
    ),
  ]),
);

// Last-resort shape so `document` stays non-null even if every payload
// fails normalization - the snapshot gate (`--check`) makes this unreachable
// in practice, but the type must never admit "no content".
const EMPTY_SITE_DOCUMENT: SiteDocument = {
  basics: { fullName: '', links: [] },
  summary: '',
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

/** Locale -> en -> first non-empty list, mirroring `resolveDocument`. */
function pickProjects(
  projects: Record<string, GithubProject[]> | undefined,
  locale: string,
): GithubProject[] {
  if (projects === undefined) return [];
  const fallback = Object.values(projects).find((list) => list.length > 0);
  return projects[locale] ?? projects.en ?? fallback ?? [];
}

/** A populated projects map is authoritative - even an empty list means the
 *  feed genuinely has no projects. An absent/empty map means GitHub
 *  degraded server-side, so the committed snapshot fills in. */
function resolveProjects(
  api: PortfolioSitePayload | null,
  locale: string,
): GithubProject[] {
  const map = api?.projects;
  if (map !== undefined && Object.keys(map).length > 0) {
    return pickProjects(map, locale);
  }
  return pickProjects(snapshotProjectsByLocale, locale);
}

async function fetchSite(): Promise<PortfolioSitePayload | null> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/portfolio/site`);
    if (!response.ok) return null;
    return normalizeSitePayload(await response.json());
  } catch {
    return null;
  }
}

async function refreshFromApi(): Promise<void> {
  const site = await fetchSite();
  const source: PortfolioSiteDataSource = site !== null ? 'api' : 'snapshot';
  publishReadyStates(
    site ?? snapshotDocuments,
    source,
    source === 'api' ? null : SNAPSHOT_AS_OF,
  );
}

function publishReadyStates(
  site: PortfolioSitePayload | null,
  source: PortfolioSiteDataSource,
  asOf: string | null,
): void {
  for (const locale of LOCALES) {
    states.set(locale, {
      status: 'ready',
      source,
      asOf,
      document: resolveDocument(site, locale),
      projects: resolveProjects(site, locale),
    });
  }

  inflight = null;
  for (const listener of listeners) listener();
}

// getSnapshot must return a stable reference - build the fallback state
// once per locale instead of allocating on every call.
const snapshotStates = new Map<string, PortfolioSiteDataState>();

/** Portfolio site content: one API fetch, committed snapshot as baseline. */
export function usePortfolioSiteData(locale: Locale): PortfolioSiteDataState {
  return useSyncExternalStore(
    (onStoreChange) => {
      listeners.add(onStoreChange);
      if (!states.has(locale) && inflight === null) {
        inflight = refreshFromApi();
      }
      return () => {
        listeners.delete(onStoreChange);
      };
    },
    () => {
      // The committed snapshot is the synchronous baseline - content is
      // never unavailable; the API load only upgrades source/asOf.
      const state = states.get(locale);
      if (state !== undefined) return state;
      let snapshot = snapshotStates.get(locale);
      if (snapshot === undefined) {
        snapshot = {
          status: 'loading',
          source: 'snapshot',
          asOf: SNAPSHOT_AS_OF,
          document: resolveDocument(snapshotDocuments, locale),
          projects: pickProjects(snapshotProjectsByLocale, locale),
        };
        snapshotStates.set(locale, snapshot);
      }
      return snapshot;
    },
  );
}

/** @internal Test hook: drop cached state so specs start clean. */
export function resetPortfolioSiteDataCache(): void {
  states.clear();
  inflight = null;
}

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
type SiteSkillGroup = SiteDocument['skillGroups'][number];
type SiteLanguage = SiteDocument['languages'][number];

function normalizeLink(value: unknown): SiteLink | null {
  if (!isRecord(value) || typeof value.url !== 'string') return null;
  return {
    kind: optionalString(value.kind) ?? 'other',
    url: value.url,
    label: optionalString(value.label),
  };
}

function normalizeBasics(value: unknown): SiteDocument['basics'] | null {
  if (!isRecord(value) || typeof value.fullName !== 'string') return null;
  return {
    fullName: value.fullName,
    headline: optionalString(value.headline),
    subtitle: optionalString(value.subtitle),
    location: optionalString(value.location),
    links: normalizeList(value.links, normalizeLink),
  };
}

function normalizeBullet(value: unknown): SiteBullet | null {
  if (!isRecord(value) || typeof value.text !== 'string') return null;
  return { text: value.text };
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

function normalizeSkillGroup(value: unknown): SiteSkillGroup | null {
  if (!isRecord(value) || typeof value.category !== 'string') return null;
  return { category: value.category, items: stringArray(value.items) };
}

function normalizeSiteDocument(value: unknown): SiteDocument | null {
  if (!isRecord(value)) return null;
  const basics = normalizeBasics(value.basics);
  if (basics === null) return null;

  // The site is an output edge: `{{dev_years}}` resolves here for both the
  // API payload and the committed snapshot, so stored content stays raw.
  return resolveContentTokens({
    basics,
    summary: stringOrEmpty(value.summary),
    experience: normalizeList(value.experience, normalizeExperienceEntry),
    skillGroups: normalizeList(value.skillGroups, normalizeSkillGroup),
    languages: normalizeList(value.languages, normalizeLanguage),
  });
}

function normalizeSitePayload(value: unknown): PortfolioSitePayload | null {
  if (!isRecord(value) || !isRecord(value.documents)) return null;
  const documents: Record<string, SiteDocument> = {};
  for (const [locale, doc] of Object.entries(value.documents)) {
    const normalized = normalizeSiteDocument(doc);
    if (normalized !== null) documents[locale] = normalized;
  }
  if (Object.keys(documents).length === 0) return null;
  return { documents, projects: normalizeProjectsByLocale(value.projects) };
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
    skills: stringArray(value.skills),
    summary: stringArray(value.summary),
    highlights: stringArray(value.highlights),
    topics: stringArray(value.topics),
    category: optionalString(value.category),
    featured: value.featured === true,
  };
}

function normalizeGithubProjectList(value: unknown): GithubProject[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((project) => {
    const normalized = normalizeGithubProject(project);
    return normalized === null ? [] : [normalized];
  });
}

/** `projects` on the site payload is a locale -> project-list map; absent
 *  or malformed entries normalize to empty lists per locale. */
function normalizeProjectsByLocale(
  value: unknown,
): Record<string, GithubProject[]> {
  if (!isRecord(value)) return {};
  const projects: Record<string, GithubProject[]> = {};
  for (const [locale, list] of Object.entries(value)) {
    projects[locale] = normalizeGithubProjectList(list);
  }
  return projects;
}
