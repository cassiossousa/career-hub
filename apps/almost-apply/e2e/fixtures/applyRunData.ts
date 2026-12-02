import type { ApplyFillPlan, ApplyRun } from '../../src/lib/types';

type ApplyFormField = ApplyRun['formFields'][number];

/** Canonical slots the Sólides wizard fixture is expected to resolve. */
export const SOLIDES_SLOTS: Record<string, string> = {
  full_name: 'Cassio Silva',
  first_name: 'Cassio',
  last_name: 'Silva',
  email: 'cassio.sousa@example.com',
  phone: '+55 11 98888-7777',
  location: 'São Paulo, SP',
  linkedin: 'https://linkedin.com/in/cassiosousa',
  github: 'https://github.com/cassiosousa',
  website: 'https://cassio.dev',
  salary_expectation: 'R$ 15.000',
  work_authorization: 'Sim',
  sponsorship: 'Não',
  pronouns: 'ele/dele',
};

const OBSERVACOES_FIELD: ApplyFormField = {
  key: 'observacoes',
  label: 'Observações',
  kind: 'textarea',
  required: false,
  options: [],
  section: null,
};

export function makeApplyRun(overrides: Partial<ApplyRun> = {}): ApplyRun {
  return {
    id: 7,
    applicationId: 11,
    jobId: 23,
    status: 'awaiting_fill',
    provider: 'solides',
    attempt: 1,
    formFields: [OBSERVACOES_FIELD],
    proposedAnswers: {
      observacoes: {
        value: 'Disponível para início imediato.',
        source: 'profile',
        confidence: 0.9,
      },
    },
    result: null,
    artifacts: {},
    error: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    submittedAt: null,
    ...overrides,
  };
}

export function makeFillPlan(run: ApplyRun, applyUrl: string): ApplyFillPlan {
  return { run, applyUrl, slots: { ...SOLIDES_SLOTS } };
}
