import type { Job, JobCreate } from '../../services/types/job';

export const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86400000).toISOString();

export const dateDaysAgo = (days: number) =>
  new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

export const TITLE_FRONTEND_DEVELOPER = 'Frontend Developer';
export const TITLE_SENIOR_FRONTEND_ENGINEER = 'Senior Frontend Engineer';
export const COMPANY_VETTA_BANK = 'Vetta Bank';
export const COMPANY_LUMEN_RETAIL = 'Lumen Retail';
export const COMPANY_MERIDIAN_PAY = 'Meridian Pay';
export const SKILL_REACT_NATIVE = 'React Native';
export const PERSON_NAME = 'Cassio Sousa';
export const PERSON_EMAIL = 'cassio@example.com';
export const PERSON_PHONE = '+55 71 99999-0000';
export const CONTENT_TYPE_TEXT_PLAIN = 'text/plain';
export const RESUME_SECTION_PERSONAL = 'Personal information';
export const RESUME_SECTION_PERSONAL_PT = 'Dados pessoais';
export const RESUME_SECTION_EQUAL_OPPORTUNITY = 'Equal opportunity';

type JobSeedInput = Omit<
  Job,
  'postedAt' | 'lastSeenAt' | 'createdAt' | 'closedAt' | 'tags'
> & {
  postedDays: number;
  seenDays: number;
};

/** Job fixture with derived fields: timestamps come from day offsets,
 * createdAt mirrors postedAt, and every seed job starts open/untagged. */
export function jobSeed(input: JobSeedInput): Job {
  const { postedDays, seenDays, ...rest } = input;
  const postedAt = daysAgo(postedDays);
  return {
    ...rest,
    postedAt,
    lastSeenAt: daysAgo(seenDays),
    createdAt: postedAt,
    closedAt: null,
    tags: [],
  };
}

const or = <T>(value: T | null | undefined, fallback: T): T =>
  value ?? fallback;

export function toJob(body: JobCreate, id: number): Job {
  const now = new Date().toISOString();
  return {
    id,
    source: body.source,
    externalId: or(body.externalId, null),
    url: body.url,
    title: body.title,
    company: body.company,
    location: body.location,
    area: body.area,
    level: body.level,
    contractType: or(body.contractType, null),
    description: or(body.description, ''),
    remote: or(body.remote, false),
    salaryMin: or(body.salaryMin, null),
    salaryMax: or(body.salaryMax, null),
    currency: or(body.currency, 'BRL'),
    postedAt: or(body.postedAt, null),
    lastSeenAt: null,
    closedAt: null,
    tags: or(body.tags, []),
    requirements: or(body.requirements, []),
    filterResult: or(body.filterResult, 'unevaluated'),
    createdAt: now,
  };
}
