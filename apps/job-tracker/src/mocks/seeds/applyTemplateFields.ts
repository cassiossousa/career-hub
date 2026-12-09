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
  applyField('full_name', 'text', 'Full name', RESUME_SECTION_PERSONAL),
  applyField('email', 'text', 'Email address', RESUME_SECTION_PERSONAL),
  applyField('phone', 'text', 'Phone number', RESUME_SECTION_PERSONAL),
  applyField('location', 'text', 'City or location', RESUME_SECTION_PERSONAL),
  applyField('linkedin', 'text', 'LinkedIn profile URL', LINKS),
  applyField(
    'work_authorization',
    'select',
    'Are you authorized to work in this country?',
    ELIGIBILITY,
    YES_NO_OPTIONS,
  ),
  applyField(
    'sponsorship',
    'select',
    'Will you now or in the future require visa sponsorship?',
    ELIGIBILITY,
    YES_NO_OPTIONS,
  ),
  applyField('salary_expectation', 'text', 'Salary expectations', ELIGIBILITY),
  applyField('resume', 'file', 'Resume', ATTACHMENTS),
  applyField('cover_letter', 'file', 'Cover letter', ATTACHMENTS),
  applyField('gender', 'text', 'Gender', RESUME_SECTION_EQUAL_OPPORTUNITY),
  applyField('why_us', 'textarea', 'Why do you want to work here?', QUESTIONS),
];
