import type { ResumePdfDocument } from '@career-hub/ui/components';
import type { ResumePreviewCopy } from '../services/resumePreview';
import type { ResumeDocument } from '../services/types/resume';

export const FULL_NAME = 'Ada Lovelace';

export const copy: ResumePreviewCopy = {
  presentLabel: 'Present',
  linkKindLabels: {
    github: 'GitHub',
    linkedin: 'LinkedIn',
    website: 'Website',
    email: 'Email',
    other: 'Other',
  },
  skillGroupLabels: [
    { group: 'frontend', labels: { en: 'Frontend' } },
    { group: 'cloud', labels: { en: 'Cloud' } },
  ],
};

export function makeDoc(
  overrides: Partial<ResumeDocument> = {},
): ResumeDocument {
  return {
    locale: 'en',
    summary: 'Summary text',
    basics: {
      fullName: FULL_NAME,
      headline: 'Engineer',
      subtitle: '',
      location: 'Remote',
      links: [],
    },
    ...overrides,
  };
}

export function periodAt(
  entries: { period?: string | null }[] | undefined,
  index: number,
): string | null | undefined {
  return entries?.[index]?.period;
}

export type EduEntry = NonNullable<ResumePdfDocument['education']>[number];

export type ResumeExperience = NonNullable<
  ResumeDocument['experience']
>[number];

export function resumeExperience(
  overrides: Partial<ResumeExperience> = {},
): ResumeExperience {
  return { company: 'Acme', role: 'Dev', start: '2021-03', ...overrides };
}

export function highlightsAt(
  projects: { highlights?: string[] }[] | undefined,
  index: number,
): string[] | undefined {
  return projects?.[index]?.highlights;
}
