import type { ApplyRun } from '../../services/types/applyRun';
import {
  applyField,
  RESUME_SECTION_EQUAL_OPPORTUNITY,
  RESUME_SECTION_PERSONAL,
  YES_NO_OPTIONS,
} from './seedShared';

const LINKS = 'Links';
const ELIGIBILITY = 'Eligibility';
const ATTACHMENTS = 'Attachments';
const QUESTIONS = 'Questions';

// Trimmed generic checklist (ADR 0037 fallback): one representative field
// per kind/section the apply-review UI renders - text, select, textarea,
// and file - instead of enumerating every possible employer question.
export const genericApplyFormFields: ApplyRun['formFields'] = [
  applyField({
    key: 'full_name',
    kind: 'text',
    label: 'Full name',
    section: RESUME_SECTION_PERSONAL,
  }),
  applyField({
    key: 'email',
    kind: 'text',
    label: 'Email address',
    section: RESUME_SECTION_PERSONAL,
  }),
  applyField({
    key: 'phone',
    kind: 'text',
    label: 'Phone number',
    section: RESUME_SECTION_PERSONAL,
  }),
  applyField({
    key: 'location',
    kind: 'text',
    label: 'City or location',
    section: RESUME_SECTION_PERSONAL,
  }),
  applyField({
    key: 'linkedin',
    kind: 'text',
    label: 'LinkedIn profile URL',
    section: LINKS,
  }),
  applyField({
    key: 'work_authorization',
    kind: 'select',
    label: 'Are you authorized to work in this country?',
    section: ELIGIBILITY,
    options: YES_NO_OPTIONS,
  }),
  applyField({
    key: 'sponsorship',
    kind: 'select',
    label: 'Will you now or in the future require visa sponsorship?',
    section: ELIGIBILITY,
    options: YES_NO_OPTIONS,
  }),
  applyField({
    key: 'salary_expectation',
    kind: 'text',
    label: 'Salary expectations',
    section: ELIGIBILITY,
  }),
  applyField({
    key: 'resume',
    kind: 'file',
    label: 'Resume',
    section: ATTACHMENTS,
  }),
  applyField({
    key: 'cover_letter',
    kind: 'file',
    label: 'Cover letter',
    section: ATTACHMENTS,
  }),
  applyField({
    key: 'gender',
    kind: 'text',
    label: 'Gender',
    section: RESUME_SECTION_EQUAL_OPPORTUNITY,
  }),
  applyField({
    key: 'why_us',
    kind: 'textarea',
    label: 'Why do you want to work here?',
    section: QUESTIONS,
  }),
];
