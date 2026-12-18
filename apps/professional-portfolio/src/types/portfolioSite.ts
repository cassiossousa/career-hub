/** Wire types for the public career-hub-api portfolio endpoints.
 *  Shapes mirror `PortfolioSiteResponse` / `GithubProjectsResponse`
 *  (camelCase via ApiModel). See career-hub-api ADRs 0040/0041/0047. */

interface SiteLink {
  kind: string;
  url: string;
  label?: string | undefined;
}

interface SiteBasics {
  fullName: string;
  headline?: string | undefined;
  subtitle?: string | undefined;
  location?: string | undefined;
  links: SiteLink[];
}

interface SiteBullet {
  text: string;
}

export interface SiteExperienceEntry {
  company: string;
  role: string;
  location?: string | undefined;
  /** `YYYY-MM`. */
  start: string;
  /** `YYYY-MM`; absent on open-ended roles. */
  end?: string | undefined;
  present?: boolean | undefined;
  bullets: SiteBullet[];
}

interface SiteSkillGroup {
  category: string;
  items: string[];
}

interface SiteLanguage {
  language: string;
  proficiency: string;
  /** Display-resolved for the document locale. */
  name: string;
  proficiencyLabel: string;
}

export interface SiteDocument {
  basics: SiteBasics;
  summary: string;
  experience: SiteExperienceEntry[];
  /** Derived server-side from work-experience and project text. */
  skillGroups: SiteSkillGroup[];
  languages: SiteLanguage[];
}

export interface PortfolioSitePayload {
  documents: Record<string, SiteDocument>;
  /** GitHub-sourced projects keyed by locale; editorial fields are
   *  localized via each repo's `README.<locale>.md` (ADR 0047). */
  projects: Record<string, GithubProject[]>;
}

export interface GithubProject {
  slug: string;
  title: string;
  description: string;
  repoUrl: string;
  demoUrl?: string | undefined;
  stars?: number | undefined;
  technologies: string[];
  /** Catalog skills derived server-side from summary/highlights/technologies. */
  skills: string[];
  summary: string[];
  highlights: string[];
  topics: string[];
  category?: string | undefined;
  featured: boolean;
}
