import type { ApplyRun } from '../../services/types/applyRun';
import { genericApplyFormFields } from './applyTemplateFields';
import {
  CONTENT_TYPE_TEXT_PLAIN,
  PERSON_EMAIL,
  PERSON_NAME,
  PERSON_PHONE,
} from './seedShared';

// Fabricated generic-checklist payload mirroring the backend's
// `GENERIC_FORM_FIELDS` fallback (ADR 0037) - used by `drainApplyRuns`
// for providers the mock ATS cannot inspect.
export const genericApplyTemplate: Pick<
  ApplyRun,
  'formFields' | 'proposedAnswers' | 'artifacts'
> = {
  formFields: genericApplyFormFields,
  proposedAnswers: {
    full_name: { value: PERSON_NAME, source: 'resume', confidence: 0.9 },
    first_name: { value: 'Cassio', source: 'resume', confidence: 0.9 },
    last_name: { value: 'Sousa', source: 'resume', confidence: 0.9 },
    email: { value: PERSON_EMAIL, source: 'fact', confidence: 0.8 },
    phone: { value: PERSON_PHONE, source: 'fact', confidence: 0.8 },
    location: { value: 'Salvador, Brazil', source: 'resume', confidence: 0.9 },
    linkedin: {
      value: 'https://linkedin.com/in/cassiosousa',
      source: 'resume',
      confidence: 0.9,
    },
    github: {
      value: 'https://github.com/cassiosousa',
      source: 'resume',
      confidence: 0.9,
    },
    website: { value: 'https://cassio.dev', source: 'resume', confidence: 0.9 },
    work_authorization: { value: 'Yes', source: 'fact', confidence: 0.9 },
    sponsorship: { value: 'No', source: 'fact', confidence: 0.9 },
    salary_expectation: {
      value: 'Negotiable',
      source: 'fact',
      confidence: 0.9,
    },
    resume: { value: 'resume.txt', source: 'resume', confidence: 1 },
    cover_letter: {
      value: 'cover_letter.txt',
      source: 'cover_letter',
      confidence: 0.6,
    },
    why_us: {
      value:
        'I build fast, accessible web apps and would love to bring that experience to your team.',
      source: 'ai',
      confidence: 0.6,
    },
  },
  artifacts: {
    'resume.txt': { contentType: CONTENT_TYPE_TEXT_PLAIN },
    'cover_letter.txt': { contentType: CONTENT_TYPE_TEXT_PLAIN },
  },
};
