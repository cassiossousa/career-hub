import type { Locale, Translation } from '../../types/i18n';
import type {
  SiteDocument,
  SiteExperienceEntry,
} from '../../types/portfolioSite';
import {
  canonicalSkillName,
  findSkillCategory,
  type SkillCategory,
} from '../skills';

interface RoleBulletSkill {
  category: SkillCategory;
  name: string;
}

interface RoleBullet {
  line: string;
  skills: RoleBulletSkill[];
}

export interface WorkRole {
  company: string;
  title: string;
  location?: string | undefined;
  start?: string | undefined;
  end?: string | undefined;
  present?: boolean | undefined;
  period: string;
  bullets: RoleBullet[];
}

function parseMonth(dateString: string): Date | null {
  const match = /^(\d{4})-(\d{2})$/.exec(dateString);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatMonth(date: Date, locale: Locale): string {
  return date.toLocaleDateString(locale, { year: 'numeric', month: 'short' });
}

function buildPeriod(
  entry: SiteExperienceEntry,
  t: Translation,
  locale: Locale,
): string {
  const startDate = parseMonth(entry.start);
  if (!startDate) return entry.start;

  const startStr = formatMonth(startDate, locale);
  const end = entry.end;
  if (entry.present === true || end === undefined) {
    return `${startStr} - ${t.workExperience.present}`;
  }

  const endDate = parseMonth(end);
  if (!endDate) return `${startStr} - ${end}`;

  return `${startStr} - ${formatMonth(endDate, locale)}`;
}

function resolveBulletSkills(names: readonly string[]): RoleBulletSkill[] {
  const skills: RoleBulletSkill[] = [];
  for (const raw of names) {
    const name = canonicalSkillName(raw);
    const category = findSkillCategory(name);
    if (!category) {
      console.warn(`Unknown skill "${raw}" in portfolio site content`);
      continue;
    }
    if (!skills.some((skill) => skill.name === name)) {
      skills.push({ category, name });
    }
  }
  return skills;
}

export function mapSiteExperienceToRoles(
  document: SiteDocument,
  t: Translation,
  locale: Locale,
): WorkRole[] {
  return document.experience.map((entry) => ({
    company: entry.company,
    title: entry.role,
    location: entry.location,
    start: entry.start,
    end: entry.end,
    present: entry.present,
    period: buildPeriod(entry, t, locale),
    bullets: entry.bullets.map((bullet) => ({
      line: bullet.text,
      skills: resolveBulletSkills(bullet.skills),
    })),
  }));
}

function roleStartTime(role: WorkRole): number | null {
  if (role.start === undefined) return null;
  const date = parseMonth(role.start);
  return date === null ? null : date.getTime();
}

function compareRolesByStartDesc(a: WorkRole, b: WorkRole): number {
  const aTime = roleStartTime(a);
  const bTime = roleStartTime(b);

  if (aTime === null && bTime === null) return 0;
  if (aTime === null) return 1;
  if (bTime === null) return -1;

  return bTime - aTime;
}

export function sortRolesByStart(roles: WorkRole[]): WorkRole[] {
  return roles.toSorted(compareRolesByStartDesc);
}
