import type { ApplyRun } from '../../services/types/applyRun';
import {
  applyField,
  daysAgo,
  PERSON_EMAIL,
  PERSON_NAME,
  PERSON_PHONE,
  RESUME_SECTION_PERSONAL,
  RESUME_SECTION_PERSONAL_PT,
} from './seedShared';

export const seedApplyRunsAutofill: ApplyRun[] = [
  {
    id: 4,
    applicationId: 11,
    jobId: 19,
    status: 'awaiting_fill',
    provider: 'solides',
    attempt: 1,
    formFields: [
      applyField(
        'full_name',
        'text',
        'Nome completo',
        RESUME_SECTION_PERSONAL_PT,
        [],
        true,
      ),
      applyField(
        'email',
        'text',
        'E-mail',
        RESUME_SECTION_PERSONAL_PT,
        [],
        true,
      ),
      applyField('phone', 'text', 'Telefone', RESUME_SECTION_PERSONAL_PT),
    ],
    proposedAnswers: {
      full_name: { value: PERSON_NAME, source: 'resume', confidence: 0.9 },
      email: { value: PERSON_EMAIL, source: 'fact', confidence: 1 },
      phone: { value: PERSON_PHONE, source: 'fact', confidence: 1 },
    },
    artifacts: {},
    result: null,
    error: null,
    submittedAt: null,
    createdAt: daysAgo(0),
    updatedAt: daysAgo(0),
  },
  {
    id: 5,
    applicationId: 3,
    jobId: 3,
    status: 'filled',
    provider: 'greenhouse',
    attempt: 1,
    formFields: [
      applyField('email', 'text', 'Email', RESUME_SECTION_PERSONAL, [], true),
    ],
    proposedAnswers: {
      email: { value: PERSON_EMAIL, source: 'fact', confidence: 1 },
    },
    artifacts: {},
    result: { fillReport: { done: true, pageCount: 2, filled: 8, missed: 1 } },
    error: null,
    submittedAt: null,
    createdAt: daysAgo(0),
    updatedAt: daysAgo(0),
  },
];
