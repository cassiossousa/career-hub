import type { ApplyRun } from '../../services/types/applyRun';
import {
  fileField,
  RESUME_SECTION_EQUAL_OPPORTUNITY,
  RESUME_SECTION_PERSONAL,
  selectField,
  textareaField,
  textField,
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
  textField('full_name', 'Full name', RESUME_SECTION_PERSONAL),
  textField('email', 'Email address', RESUME_SECTION_PERSONAL),
  textField('phone', 'Phone number', RESUME_SECTION_PERSONAL),
  textField('location', 'City or location', RESUME_SECTION_PERSONAL),
  textField('linkedin', 'LinkedIn profile URL', LINKS),
  selectField(
    'work_authorization',
    'Are you authorized to work in this country?',
    ELIGIBILITY,
    {
      options: YES_NO_OPTIONS,
    },
  ),
  selectField(
    'sponsorship',
    'Will you now or in the future require visa sponsorship?',
    ELIGIBILITY,
    { options: YES_NO_OPTIONS },
  ),
  textField('salary_expectation', 'Salary expectations', ELIGIBILITY),
  fileField('resume', 'Resume', ATTACHMENTS),
  fileField('cover_letter', 'Cover letter', ATTACHMENTS),
  textField('gender', 'Gender', RESUME_SECTION_EQUAL_OPPORTUNITY),
  textareaField('why_us', 'Why do you want to work here?', QUESTIONS),
];
