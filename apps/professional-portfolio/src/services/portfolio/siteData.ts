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

type PortfolioSiteDataSource = 'api' | 'snapshot' | 'mixed';

export interface PortfolioSiteDataState {
  /** 'loading' only while the API refresh is in flight — snapshot content
   *  is already populated, so consumers never gate rendering on it. */
  status: 'loading' | 'ready';
  /** Which upstream served each section: both api, both snapshot, or mixed. */
  source: PortfolioSiteDataSource;
  /** Snapshot `generatedAt` — set only when snapshot data is being served. */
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

function normalizeSiteDocument(value: unknown): SiteDocument | null {
  if (!isRecord(value) || !isRecord(value.basics)) return null;
  const basics = value.basics;
  if (typeof basics.fullName !== 'string') return null;

  const links = Array.isArray(basics.links)
    ? basics.links.flatMap((link) => {
        if (!isRecord(link) || typeof link.url !== 'string') return [];
        return [
          {
            kind: typeof link.kind === 'string' ? link.kind : 'other',
            url: link.url,
            label: typeof link.label === 'string' ? link.label : undefined,
          },
        ];
      })
    : [];

  const experience = Array.isArray(value.experience)
    ? value.experience.flatMap((entry) => {
        if (
          !isRecord(entry) ||
          typeof entry.company !== 'string' ||
          typeof entry.role !== 'string' ||
          typeof entry.start !== 'string'
        ) {
          return [];
        }
        return [
          {
            company: entry.company,
            role: entry.role,
            location:
              typeof entry.location === 'string' ? entry.location : undefined,
            start: entry.start,
            end: typeof entry.end === 'string' ? entry.end : undefined,
            present: entry.present === true ? true : undefined,
            bullets: Array.isArray(entry.bullets)
              ? entry.bullets.flatMap((bullet) => {
                  if (!isRecord(bullet) || typeof bullet.text !== 'string') {
                    return [];
                  }
                  return [
                    {
                      text: bullet.text,
                      skills: stringArray(bullet.skills),
                    },
                  ];
                })
              : [],
          },
        ];
      })
    : [];

  const languages = Array.isArray(value.languages)
    ? value.languages.flatMap((language) => {
        if (
          !isRecord(language) ||
          typeof language.name !== 'string' ||
          typeof language.proficiencyLabel !== 'string'
        ) {
          return [];
        }
        return [
          {
            language:
              typeof language.language === 'string' ? language.language : '',
            proficiency:
              typeof language.proficiency === 'string'
                ? language.proficiency
                : '',
            name: language.name,
            proficiencyLabel: language.proficiencyLabel,
          },
        ];
      })
    : [];

  return {
    basics: {
      fullName: basics.fullName,
      headline:
        typeof basics.headline === 'string' ? basics.headline : undefined,
      subtitle:
        typeof basics.subtitle === 'string' ? basics.subtitle : undefined,
      location:
        typeof basics.location === 'string' ? basics.location : undefined,
      links,
    },
    summary: typeof value.summary === 'string' ? value.summary : '',
    summarySkills: stringArray(value.summarySkills),
    experience,
    skillGroups: [],
    languages,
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
    description: typeof value.description === 'string' ? value.description : '',
    repoUrl: value.repoUrl,
    demoUrl: typeof value.demoUrl === 'string' ? value.demoUrl : undefined,
    stars: typeof value.stars === 'number' ? value.stars : undefined,
    technologies: stringArray(value.technologies),
    summary: stringArray(value.summary),
    highlights: stringArray(value.highlights),
    topics: stringArray(value.topics),
    category: typeof value.category === 'string' ? value.category : undefined,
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
// fails normalization — the snapshot gate (`--check`) makes this unreachable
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
  const documents: Record<string, SiteDocument | undefined> | undefined =
    payload?.documents;
  return (
    documents?.[locale] ??
    documents?.en ??
    (documents ? Object.values(documents)[0] : undefined) ??
    EMPTY_SITE_DOCUMENT
  );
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

async function load(): Promise<void> {
  if (inflight !== null) return inflight;

  inflight = (async () => {
    const [apiSite, apiProjects] = await Promise.all([
      fetchSection('/api/portfolio/site', normalizeSitePayload),
      fetchSection('/api/github/projects', (value) => {
        const projects = normalizeProjectsPayload(value);
        return projects === null ? null : { projects };
      }),
    ]);

    const site = apiSite ?? snapshotDocuments;
    const projects = apiProjects?.projects ?? snapshotProjects ?? [];
    const docSource: PortfolioSiteDataSource =
      apiSite !== null ? 'api' : 'snapshot';
    const projectSource: PortfolioSiteDataSource =
      apiProjects !== null ? 'api' : 'snapshot';
    const source: PortfolioSiteDataSource =
      docSource === projectSource ? docSource : 'mixed';
    const asOf = source === 'api' ? null : SNAPSHOT_AS_OF;

    for (const locale of LOCALES) {
      const document = resolveDocument(site, locale);
      states.set(locale, {
        status: 'ready',
        source,
        asOf,
        document,
        projects,
      });
    }

    inflight = null;
    for (const listener of listeners) listener();
  })();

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

// getSnapshot must return a stable reference — build the fallback state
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
  // The committed snapshot is the synchronous baseline — content is never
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
