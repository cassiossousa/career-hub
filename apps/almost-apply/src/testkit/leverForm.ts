import type { ActiveFill } from '../api/activeFill';
import {
  type FormField,
  makeActiveFill,
  makeFormField,
  type ProposedAnswer,
} from './specHelpers';

const LEVER_APPLY_URL =
  'https://jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply';

// Lever card question keys, shared by the formFields and proposedAnswers
// maps so a fixture edit can't drift the two apart.
const CARD_EDUCATION = 'cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]';
const CARD_EXPERIENCE = 'cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]';
const CARD_YEARS = 'cards[079aa22b-4938-4a51-9440-350467201600][field0]';
const CARD_AREAS = 'cards[079aa22b-4938-4a51-9440-350467201600][field1]';

const EDUCATION_LABEL = 'What is your highest level of education?';
const EXPERIENCE_LABEL = 'How many years of experience do you have?';
const YEARS_LABEL =
  'How many years of experience do you have developing and/or managing facility-based energy efficiency design and MEP retrofit projects';
const AREAS_LABEL =
  'Select areas in which you have previous experience/credentials';

const LEVER_FORM_FIELDS: FormField[] = [
  makeFormField({
    key: CARD_EDUCATION,
    label: EDUCATION_LABEL,
    kind: 'select',
  }),
  makeFormField({
    key: CARD_EXPERIENCE,
    label: EXPERIENCE_LABEL,
    kind: 'select',
  }),
  makeFormField({ key: CARD_YEARS, label: YEARS_LABEL, kind: 'select' }),
  makeFormField({ key: CARD_AREAS, label: AREAS_LABEL, kind: 'multiselect' }),
];

const RESUME = { source: 'resume', confidence: 0.9 } as const;

const LEVER_PROPOSED_ANSWERS: Record<string, ProposedAnswer> = {
  [CARD_EDUCATION]: { ...RESUME, value: 'Bachelor\u2019s degree' },
  [CARD_EXPERIENCE]: { ...RESUME, value: '2 - 5 years' },
  [CARD_YEARS]: { ...RESUME, value: '3-5 years' },
  [CARD_AREAS]: {
    ...RESUME,
    value: 'HVAC design in existing buildings, ASHRAE Level II energy audits',
  },
};

/** ActiveFill shared by the Lever driver spec and runBoundedFill e2e. */
export function leverActiveFill(): ActiveFill {
  return makeActiveFill({
    runId: 21,
    provider: 'lever',
    applyUrl: LEVER_APPLY_URL,
    slots: {
      full_name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+5511999999999',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/ada',
    },
    formFields: LEVER_FORM_FIELDS,
    proposedAnswers: LEVER_PROPOSED_ANSWERS,
  });
}
