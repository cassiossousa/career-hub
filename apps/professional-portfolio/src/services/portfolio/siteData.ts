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
  normalizeProjectsPayload,
  normalizeSitePayload,
} from './siteDataNormalize';

type PortfolioSiteDataSource = 'api' | 'snapshot' | 'mixed';

export interface PortfolioSiteDataState {
  /** 'loading' only while the API refresh is in flight - snapshot content
   *  is already populated, so consumers never gate rendering on it. */
  status: 'loading' | 'ready';
  /** Which upstream served each section: both api, both snapshot, or mixed. */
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

// Committed per-locale snapshots (`{locale, document, projects}`) are the
// fallback when the API is unreachable; `projects` is identical across
// locales, so any file's copy serves every locale.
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

async function refreshFromApi(): Promise<void> {
  const [apiSite, apiProjects] = await Promise.all([
    fetchSection('/api/portfolio/site', normalizeSitePayload),
    fetchSection('/api/github/projects', (value) => {
      const projects = normalizeProjectsPayload(value);
      return projects === null ? null : { projects };
    }),
  ]);

  const source = combinedSource(apiSite !== null, apiProjects !== null);
  publishReadyStates(
    apiSite ?? snapshotDocuments,
    apiProjects?.projects ?? snapshotProjects ?? [],
    source,
    source === 'api' ? null : SNAPSHOT_AS_OF,
  );
}

function combinedSource(
  docFromApi: boolean,
  projectsFromApi: boolean,
): PortfolioSiteDataSource {
  if (docFromApi !== projectsFromApi) return 'mixed';
  return docFromApi ? 'api' : 'snapshot';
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

// getSnapshot must return a stable reference - build the fallback state
// once per locale instead of allocating on every call.
const snapshotStates = new Map<string, PortfolioSiteDataState>();

/** Portfolio site content: API first, committed snapshot per section. */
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
          projects: snapshotProjects ?? [],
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
