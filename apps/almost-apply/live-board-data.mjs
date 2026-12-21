// Seed data for live-board-check.mjs: one ActiveFill plan per supported
// board, mirroring the apply-page formFields/proposedAnswers the backend
// inspection adapter emits. Kept separate so the check script stays under
// the file-length gate.

const field = (key, label, kind = 'text') => ({
  key,
  label,
  kind,
  required: false,
  options: [],
  section: null,
});
const answer = (value) => ({ source: 'resume', confidence: 0.9, value });

export const BOARDS = {
  workable: {
    applyUrl: 'https://apply.workable.com/huggingface/j/81B46579FE/apply/',
    provider: 'workable',
    runId: 9001,
    slots: {
      first_name: 'E2E',
      last_name: 'Check',
      email: 'e2e-check@example.com',
      phone: '+15550001111',
      salary_expectation: '1',
    },
    formFields: [field('cover_letter', 'Cover letter', 'textarea')],
    proposedAnswers: {
      cover_letter: answer('E2E live check - not a real application.'),
    },
  },
  greenhouse: {
    applyUrl: 'https://job-boards.greenhouse.io/figma/jobs/5426468004',
    provider: 'greenhouse',
    runId: 9002,
    slots: {
      first_name: 'E2E',
      last_name: 'Check',
      email: 'e2e-check@example.com',
      phone: '+15550001111',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/e2e-check',
      website: 'https://e2e-check.dev',
    },
    formFields: [
      field('why_figma', 'Why do you want to join Figma?', 'textarea'),
    ],
    proposedAnswers: {
      why_figma: answer('E2E live check - not a real application.'),
    },
  },
  lever: {
    applyUrl:
      'https://jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply',
    provider: 'lever',
    runId: 9003,
    slots: {
      full_name: 'E2E Check',
      email: 'e2e-check@example.com',
      phone: '+15550001111',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/e2e-check',
    },
    // Mirrors what the backend Lever adapter now emits: standard fields
    // plus cards[{id}][field{N}] rows for the posting's custom questions.
    formFields: [
      field('org', 'Current company'),
      field(
        'cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]',
        'What is your highest level of education?',
        'select',
      ),
      field(
        'cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]',
        'How many years of experience do you have?',
        'select',
      ),
      field(
        'cards[079aa22b-4938-4a51-9440-350467201600][field0]',
        'How many years of experience do you have developing and/or managing facility-based energy efficiency design and MEP retrofit projects',
        'select',
      ),
      field(
        'cards[079aa22b-4938-4a51-9440-350467201600][field1]',
        'Select areas in which you have previous experience/credentials',
        'multiselect',
      ),
    ],
    proposedAnswers: {
      org: answer('E2E Check Org'),
      'cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]': answer(
        'Bachelor\u2019s degree',
      ),
      'cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]':
        answer('2 - 5 years'),
      'cards[079aa22b-4938-4a51-9440-350467201600][field0]':
        answer('3-5 years'),
      'cards[079aa22b-4938-4a51-9440-350467201600][field1]': answer(
        'HVAC design in existing buildings, ASHRAE Level II energy audits',
      ),
    },
  },
  ashby: {
    applyUrl:
      'https://jobs.ashbyhq.com/openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3/application',
    provider: 'ashby',
    runId: 9004,
    slots: {
      full_name: 'E2E Check',
      email: 'e2e-check@example.com',
      phone: '+15550001111',
      linkedin: 'https://linkedin.com/in/e2e-check',
    },
    formFields: [],
    proposedAnswers: {},
  },
};
