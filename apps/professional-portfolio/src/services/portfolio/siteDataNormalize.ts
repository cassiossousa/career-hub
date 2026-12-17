import type {
  GithubProject,
  PortfolioSitePayload,
  SiteDocument,
  SiteExperienceEntry,
} from '../../types/portfolioSite';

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

export function normalizeSitePayload(
  value: unknown,
): PortfolioSitePayload | null {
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
    summary: stringArray(value.summary),
    highlights: stringArray(value.highlights),
    topics: stringArray(value.topics),
    category: optionalString(value.category),
    featured: value.featured === true,
  };
}

export function normalizeGithubProjectList(value: unknown): GithubProject[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((project) => {
    const normalized = normalizeGithubProject(project);
    return normalized === null ? [] : [normalized];
  });
}

/** `projects` on the site payload is a locale -> project-list map; absent
 *  or malformed entries normalize to empty lists per locale. */
export function normalizeProjectsByLocale(
  value: unknown,
): Record<string, GithubProject[]> {
  if (!isRecord(value)) return {};
  const projects: Record<string, GithubProject[]> = {};
  for (const [locale, list] of Object.entries(value)) {
    projects[locale] = normalizeGithubProjectList(list);
  }
  return projects;
}
