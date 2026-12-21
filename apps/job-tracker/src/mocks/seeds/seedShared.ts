import type { ApplyFormField } from '../../services/types/applyRun';
import type { Job, JobCreate, SalaryPeriod } from '../../services/types/job';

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
export const PERSON_NAME = 'Ada Lovelace';
export const PERSON_EMAIL = 'ada@example.com';
export const PERSON_PHONE = '+55 71 99999-0000';
export const CONTENT_TYPE_TEXT_PLAIN = 'text/plain';
export const YES_NO_OPTIONS = ['Yes', 'No'];
export const RESUME_SECTION_PERSONAL = 'Personal information';
export const RESUME_SECTION_PERSONAL_PT = 'Dados pessoais';
export const RESUME_SECTION_EQUAL_OPPORTUNITY = 'Equal opportunity';

type JobSeedInput = Omit<
  Job,
  'postedAt' | 'lastSeenAt' | 'createdAt' | 'closedAt' | 'tags' | 'salaryPeriod'
> & {
  postedDays: number;
  seenDays: number;
  salaryPeriod?: SalaryPeriod | undefined;
};

/** Job fixture with derived fields: timestamps come from day offsets,
 * createdAt mirrors postedAt, and every seed job starts open/untagged. */
function jobSeed(input: JobSeedInput): Job {
  const { postedDays, seenDays, salaryPeriod, ...rest } = input;
  const postedAt = daysAgo(postedDays);
  // Salary-disclosed seeds get a plausible cadence so benchmarks have data;
  // BRL postings are monthly CLT, everything else annual.
  const inferredPeriod: SalaryPeriod =
    salaryPeriod ??
    (rest.salaryMin !== null || rest.salaryMax !== null
      ? rest.currency === 'BRL'
        ? 'monthly'
        : 'annual'
      : 'unknown');
  return {
    ...rest,
    salaryPeriod: inferredPeriod,
    postedAt,
    lastSeenAt: daysAgo(seenDays),
    createdAt: postedAt,
    closedAt: null,
    tags: [],
  };
}

type JobRequirement = Job['requirements'][number];

/** One-line requirement fixture for compact job seeds. */
export const req = (
  text: string,
  classification: JobRequirement['classification'],
  weight: number,
): JobRequirement => ({ text, classification, weight });

type JobSpecInput = Partial<JobSeedInput> &
  Pick<
    JobSeedInput,
    | 'id'
    | 'source'
    | 'title'
    | 'company'
    | 'location'
    | 'area'
    | 'level'
    | 'description'
    | 'postedDays'
    | 'seenDays'
  >;

/** Compact job fixture: uncommon fields default to the most frequent
 * seed values so each entry only declares what makes it distinct. */
export function jobSpec(input: JobSpecInput): Job {
  return jobSeed({
    externalId: null,
    url: `https://jobs.example.com/${input.source}/${input.id}`,
    contractType: 'CLT',
    remote: true,
    salaryMin: null,
    salaryMax: null,
    currency: 'BRL',
    requirements: [],
    filterResult: 'passed',
    ...input,
  });
}

const or = <T>(value: T | null | undefined, fallback: T): T =>
  value ?? fallback;

interface ApplyFieldInput {
  key: string;
  kind: ApplyFormField['kind'];
  label: string;
  section: string | null;
  options?: string[];
  required?: boolean;
}

/** One-line apply-form field fixture for compact apply-run seeds. */
export function applyField(input: ApplyFieldInput): ApplyFormField {
  return {
    key: input.key,
    kind: input.kind,
    label: input.label,
    options: input.options ?? [],
    required: input.required ?? false,
    section: input.section,
  };
}

/** Positional shorthands for the dominant field kinds - seeds declare only
 * what makes each field distinct instead of repeating `kind`/`options`. */
export const textField = (
  key: string,
  label: string,
  section: string | null,
  required = false,
): ApplyFormField =>
  applyField({ key, kind: 'text', label, section, required });

export const selectField = (
  key: string,
  label: string,
  section: string | null,
  opts: { options: string[]; required?: boolean },
): ApplyFormField =>
  applyField({
    key,
    kind: 'select',
    label,
    section,
    options: opts.options,
    required: opts.required ?? false,
  });

export const fileField = (
  key: string,
  label: string,
  section: string | null,
  required = false,
): ApplyFormField =>
  applyField({ key, kind: 'file', label, section, required });

export const textareaField = (
  key: string,
  label: string,
  section: string | null,
  required = false,
): ApplyFormField =>
  applyField({ key, kind: 'textarea', label, section, required });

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
    salaryPeriod: or(body.salaryPeriod, 'unknown'),
    postedAt: or(body.postedAt, null),
    lastSeenAt: null,
    closedAt: null,
    tags: or(body.tags, []),
    requirements: or(body.requirements, []),
    filterResult: or(body.filterResult, 'unevaluated'),
    createdAt: now,
    isFavorite: false,
    discardedAt: null,
  };
}
