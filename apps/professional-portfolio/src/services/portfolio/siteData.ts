import { useSyncExternalStore } from 'react';

import { apiBaseUrl } from '../../app/env';
import snapshotEn from '../../data/portfolio.snapshot.en.json';
import snapshotPtBr from '../../data/portfolio.snapshot.pt-BR.json';
import { LOCALES, type Locale } from '../../types/i18n';
import type {
  GithubProject,
  PortfolioSitePayload,
  SiteDocument,
} from '../../types/portfolioSite';
import {
  normalizeGithubProjectList,
  normalizeSitePayload,
} from './siteDataNormalize';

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
