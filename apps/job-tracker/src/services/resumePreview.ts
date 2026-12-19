import type { ResumePdfDocument } from '@career-hub/ui/components';
import {
  resolveContentTokens,
  resumePdfDocumentSchema,
} from '@career-hub/ui/pdf';
import { skillGroupDisplayName } from './skillGroups';
import type {
  ExperienceEntry,
  PortfolioBasics,
  PortfolioContent,
  PortfolioLanguage,
  PortfolioLink,
  ProjectEntry,
  SkillGroup,
} from './types/portfolio';
import type {
  CertificationEntry,
  EducationEntry,
  LanguageEntry,
  ResumeDocument,
} from './types/resume';
import type { SkillGroupLabels } from './types/skills';

export interface ResumePreviewCopy {
  presentLabel: string;
  linkKindLabels: Record<PortfolioLink['kind'], string>;
  skillGroupLabels: readonly SkillGroupLabels[];
}

function toBasics(
  basics: PortfolioBasics,
  copy: ResumePreviewCopy,
): ResumePdfDocument['basics'] {
  return {
    fullName: basics.fullName,
    headline: basics.headline || undefined,
    subtitle: basics.subtitle || undefined,
    location: basics.location || undefined,
    links: (basics.links ?? [])
      .filter((link) => link.url.trim() !== '')
      .map((link) => ({
        label: link.label || copy.linkKindLabels[link.kind],
        url: link.url,
      })),
  };
}

function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim() === '';
}

function isEmptyExperience(entry: ExperienceEntry): boolean {
  const fields = [
    entry.company,
    entry.role,
    entry.location,
    entry.start,
    entry.end,
  ];
  return (
    fields.every(isBlank) &&
    (entry.bullets ?? []).every((bullet) => isBlank(bullet.text))
  );
}

function toExperience(
  entry: ExperienceEntry,
  formatMonthYear: FormatMonthYear,
  copy: ResumePreviewCopy,
): NonNullable<ResumePdfDocument['experience']>[number] {
  return {
    company: entry.company,
    role: entry.role,
    location: entry.location ?? undefined,
    period: formatPeriod(entry.start, entry.end, entry.present, {
      formatMonthYear,
      presentLabel: copy.presentLabel,
    }),
    bullets: (entry.bullets ?? []).map((bullet) => bullet.text),
  };
}

function toProject(
  entry: ProjectEntry,
): NonNullable<ResumePdfDocument['projects']>[number] {
  return {
    title: entry.title,
    technologies: entry.technologies,
    repoUrl: entry.repoUrl,
    demoUrl: entry.demoUrl,
    highlights:
      entry.highlights && entry.highlights.length > 0
        ? entry.highlights
        : entry.summary
          ? [entry.summary]
          : [],
  };
}

function toSkillGroup(
  group: SkillGroup,
  copy: ResumePreviewCopy,
  locale: string,
): NonNullable<ResumePdfDocument['skillGroups']>[number] {
  return {
    category: skillGroupDisplayName(
      group.category,
      copy.skillGroupLabels,
      locale,
    ),
    items: group.items ?? [],
  };
}

function toEducation(
  entry: EducationEntry,
  formatMonthYear: FormatMonthYear,
): NonNullable<ResumePdfDocument['education']>[number] {
  return {
    institution: entry.institution,
    degree: entry.degree,
    fieldOfStudy: entry.fieldOfStudy ?? undefined,
    period: formatOptionalPeriod(entry.start, entry.end, formatMonthYear),
    details: entry.details ?? undefined,
  };
}

function toCertification(
  entry: CertificationEntry,
): NonNullable<ResumePdfDocument['certifications']>[number] {
  return {
    name: entry.name,
    issuer: entry.issuer ?? undefined,
    year:
      entry.year === null || entry.year === undefined
        ? undefined
        : String(entry.year),
  };
}

function toLanguage(
  entry: LanguageEntry,
): NonNullable<ResumePdfDocument['languages']>[number] {
  return {
    name: entry.name,
    proficiency: entry.proficiency ?? undefined,
  };
}

const LABEL_FALLBACK_LOCALE = 'en';

function orEmpty<T>(list: readonly T[] | null | undefined): T[] {
  return [...(list ?? [])];
}

function humanizeEnum(value: string): string {
  return value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

function resolveLanguageLabel(
  entry: PortfolioLanguage,
  locale: string,
  field: 'name' | 'proficiency',
): string | undefined {
  for (const candidate of [locale, LABEL_FALLBACK_LOCALE]) {
    const value = entry.labels?.[candidate]?.[field];
    if (typeof value === 'string' && value !== '') return value;
  }
  return undefined;
}

export function toPortfolioLanguage(
  entry: PortfolioLanguage,
  locale: string,
): LanguageEntry {
  return {
    name:
      resolveLanguageLabel(entry, locale, 'name') ??
      humanizeEnum(entry.language),
    proficiency:
      resolveLanguageLabel(entry, locale, 'proficiency') ??
      humanizeEnum(entry.proficiency),
  };
}

/** Maps the editable resume document into the viewer's presentation model. */
export function toResumePdfDocument(
  doc: ResumeDocument,
  locale: string,
  copy: ResumePreviewCopy,
): ResumePdfDocument {
  const formatMonthYear = createMonthYearFormat(locale);
  // Preview/PDF is an output edge: `{{dev_years}}` resolves here while the
  // editable document keeps the raw token.
  const resolved = resolveContentTokens(doc);
  return resumePdfDocumentSchema.parse({
    basics: toBasics(resolved.basics, copy),
    summary: resolved.summary.trim() === '' ? undefined : resolved.summary,
    experience: orEmpty(resolved.experience)
      .filter((entry) => !isEmptyExperience(entry))
      .map((entry) => toExperience(entry, formatMonthYear, copy)),
    projects: orEmpty(resolved.projects).map(toProject),
    skillGroups: orEmpty(resolved.skillGroups).map((group) =>
      toSkillGroup(group, copy, locale),
    ),
    education: orEmpty(resolved.education).map((entry) =>
      toEducation(entry, formatMonthYear),
    ),
    certifications: orEmpty(resolved.certifications).map(toCertification),
    languages: orEmpty(resolved.languages).map(toLanguage),
  });
}

/** Maps the editable portfolio document into the viewer's presentation model. */
export function toPortfolioPdfDocument(
  content: PortfolioContent,
  locale: string,
  copy: ResumePreviewCopy,
): ResumePdfDocument {
  return toResumePdfDocument(
    {
      locale,
      summary: content.summary ?? '',
      basics: content.basics,
      experience: content.experience,
      skillGroups: content.skillGroups,
      // Portfolio projects are no longer editable; stored entries stay in the
      // document contract but must not resurface in the preview.
      projects: [],
      languages: (content.languages ?? []).map((entry) =>
        toPortfolioLanguage(entry, locale),
      ),
    },
    locale,
    copy,
  );
}

/** @internal exported for white-box period-format specs only */
export type FormatMonthYear = (value: string) => string | null;

const MONTH_YEAR_PATTERN = /^(\d{4})-(\d{2})$/;

/** @internal exported for white-box period-format specs only */
export function createMonthYearFormat(locale: string): FormatMonthYear {
  const formatter = new Intl.DateTimeFormat(locale, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return (value) => {
    const match = MONTH_YEAR_PATTERN.exec(value);
    const parsed = match === null ? null : parseMonthYear(match);
    if (parsed === null) return null;
    return formatter.format(
      new Date(Date.UTC(parsed.year, parsed.month - 1, 1)),
    );
  };
}

function parseMonthYear(
  match: RegExpExecArray,
): { year: number; month: number } | null {
  const year = Number.parseInt(String(match[1]), 10);
  const month = Number.parseInt(String(match[2]), 10);
  if (!Number.isInteger(year) || month < 1 || month > 12) return null;
  return { year, month };
}

interface PeriodFormat {
  formatMonthYear: FormatMonthYear;
  presentLabel: string;
}

/** @internal exported for white-box period-format specs only */
export function formatPeriod(
  start: string,
  end: string | null | undefined,
  present: boolean | null | undefined,
  { formatMonthYear, presentLabel }: PeriodFormat,
): string {
  const startLabel = start ? (formatMonthYear(start) ?? start) : '';
  // ``present`` absent means a pre-flag document: ``end: null`` keeps its
  // legacy "ongoing" rendering; an explicit false suppresses the label.
  const endLabel = end
    ? (formatMonthYear(end) ?? end)
    : present === false
      ? ''
      : presentLabel;
  return [startLabel, endLabel].filter(Boolean).join(' - ');
}

/** @internal exported for white-box period-format specs only */
export function formatOptionalPeriod(
  start: string | null | undefined,
  end: string | null | undefined,
  formatMonthYear: FormatMonthYear,
): string | undefined {
  const parts = [start, end]
    .filter((value): value is string => Boolean(value))
    .map((value) => formatMonthYear(value) ?? value);
  return parts.length > 0 ? parts.join(' - ') : undefined;
}
