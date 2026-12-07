import type { ApplyRun } from '../../services/types/applyRun';
import {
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
      {
        key: 'full_name',
        kind: 'text',
        label: 'Nome completo',
        options: [],
        required: true,
        section: RESUME_SECTION_PERSONAL_PT,
      },
      {
        key: 'email',
        kind: 'text',
        label: 'E-mail',
        options: [],
        required: true,
        section: RESUME_SECTION_PERSONAL_PT,
      },
      {
        key: 'phone',
        kind: 'text',
        label: 'Telefone',
        options: [],
        required: false,
        section: RESUME_SECTION_PERSONAL_PT,
      },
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
      {
        key: 'email',
        kind: 'text',
        label: 'Email',
        options: [],
        required: true,
        section: RESUME_SECTION_PERSONAL,
      },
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
