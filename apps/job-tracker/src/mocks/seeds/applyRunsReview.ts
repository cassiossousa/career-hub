import type { ApplyRun } from '../../services/types/applyRun';
import {
  applyField,
  CONTENT_TYPE_TEXT_PLAIN,
  daysAgo,
  PERSON_EMAIL,
  PERSON_PHONE,
  RESUME_SECTION_PERSONAL,
  YES_NO_OPTIONS,
} from './seedShared';

const PERSONAL = RESUME_SECTION_PERSONAL;
const ELIGIBILITY = 'Eligibility';
const ATTACHMENTS = 'Attachments';
const LINKS = 'Links';

export const seedApplyRunsReview: ApplyRun[] = [
  {
    id: 1,
    applicationId: 3,
    jobId: 3,
    status: 'ready_for_review',
    provider: 'greenhouse',
    attempt: 1,
    formFields: [
      applyField('first_name', 'text', 'First name', PERSONAL, [], true),
      applyField('last_name', 'text', 'Last name', PERSONAL, [], true),
      applyField('email', 'text', 'Email', PERSONAL, [], true),
      applyField('phone', 'text', 'Phone', PERSONAL),
      applyField(
        'work_authorization',
        'select',
        'Are you authorized to work in Brazil?',
        ELIGIBILITY,
        YES_NO_OPTIONS,
        true,
      ),
      applyField(
        'requires_sponsorship',
        'select',
        'Will you now or in the future require sponsorship?',
        ELIGIBILITY,
        YES_NO_OPTIONS,
        true,
      ),
      applyField('resume', 'file', 'Resume/CV', ATTACHMENTS, [], true),
      applyField('cover_letter', 'file', 'Cover letter', ATTACHMENTS),
      applyField('linkedin_url', 'text', 'LinkedIn profile URL', LINKS),
      applyField(
        'motivation',
        'textarea',
        'Why do you want to work at Waymark?',
        null,
      ),
    ],
    proposedAnswers: {
      first_name: { value: 'Cassio', source: 'resume', confidence: 0.9 },
      last_name: { value: 'Sousa', source: 'resume', confidence: 0.9 },
      email: { value: PERSON_EMAIL, source: 'fact', confidence: 1 },
      phone: { value: PERSON_PHONE, source: 'fact', confidence: 1 },
      work_authorization: { value: 'Yes', source: 'fact', confidence: 1 },
      requires_sponsorship: { value: 'No', source: 'fact', confidence: 1 },
      resume: { value: 'resume.txt', source: 'resume', confidence: 1 },
      cover_letter: {
        value: 'cover_letter.txt',
        source: 'cover_letter',
        confidence: 1,
      },
      linkedin_url: {
        value: 'https://linkedin.com/in/cassiosousa',
        source: 'fact',
        confidence: 1,
      },
      motivation: {
        value:
          "Waymark's focus on reliable data infrastructure matches the systems I have spent years building. I would bring hands-on React and TypeScript experience plus a track record of shipping accessible, well-tested products.",
        source: 'ai',
        confidence: 0.6,
      },
    },
    artifacts: {
      'resume.txt': { contentType: CONTENT_TYPE_TEXT_PLAIN },
      'cover_letter.txt': { contentType: CONTENT_TYPE_TEXT_PLAIN },
    },
    result: null,
    error: null,
    submittedAt: null,
    createdAt: daysAgo(0),
    updatedAt: daysAgo(0),
  },
  {
    id: 2,
    applicationId: 6,
    jobId: 12,
    status: 'submitted',
    provider: 'lever',
    attempt: 1,
    formFields: [],
    proposedAnswers: {},
    artifacts: {},
    result: { confirmation: 'lever-ok' },
    error: null,
    submittedAt: daysAgo(1),
    createdAt: daysAgo(2),
    updatedAt: daysAgo(1),
  },
  {
    id: 3,
    applicationId: 5,
    jobId: 11,
    status: 'needs_human',
    provider: 'unknown',
    attempt: 2,
    formFields: [
      applyField('captcha', 'unknown', 'Security check', null, [], true),
    ],
    proposedAnswers: {},
    artifacts: {},
    result: null,
    error: 'captcha required - complete the application manually',
    submittedAt: null,
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];
