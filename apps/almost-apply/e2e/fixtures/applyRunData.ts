import {
  fakeBirthDate,
  fakeCpf,
  fakePhone,
  randomDigits,
  randomPick,
} from '../../src/lib/fakeIdentity';
import type { ApplyFillPlan, ApplyRun } from '../../src/lib/types';
import { SOLIDES_STEPS } from './solidesWizard';

type ApplyFormField = ApplyRun['formFields'][number];

/**
 * Every value below is synthetic and randomized per call - e2e fixtures must
 * never carry real PII (names, CPF, birth date, contacts, demographics), and
 * real data lives only in the job-tracker-api database via the API.
 * Generators live in `src/lib/fakeIdentity.ts` (unit-tested there).
 */

const pick = randomPick;

const FIRST_NAMES = [
  'Ana',
  'Bruno',
  'Carla',
  'Diego',
  'Elisa',
  'Felipe',
  'Gabi',
  'Hugo',
  'Iris',
  'Joao',
  'Lara',
  'Marcos',
  'Nina',
  'Otto',
  'Paula',
  'Rafael',
  'Sofia',
  'Tiago',
  'Vera',
  'Wesley',
] as const;
const LAST_NAMES = [
  'Almeida',
  'Barbosa',
  'Cardoso',
  'Duarte',
  'Esteves',
  'Fontes',
  'Gomes',
  'Henrique',
  'Iglesias',
  'Jaques',
  'Klein',
  'Lopes',
  'Mendes',
  'Nogueira',
  'Oliveira',
  'Pereira',
  'Queiroz',
  'Ramos',
  'Teixeira',
  'Vieira',
] as const;
// Only cities that exist as options in the wizard's "Cidade" combobox -
// the engine partial-matches 'City, UF' slots onto bare city options.
const CITIES = [
  'São Paulo, SP',
  'Curitiba, PR',
  'Belo Horizonte, MG',
  'Recife, PE',
] as const;
const START_DATES = ['Imediata', '15 dias', '30 dias', '2 meses'] as const;
const OBSERVACOES = [
  'Disponível para início imediato.',
  'Aberto a realocação e modelo híbrido.',
  'Pode começar após aviso prévio de 30 dias.',
] as const;

/** Pick a random option from a wizard select/radio field by its element id. */
function pickWizardOption(fieldId: string): string {
  for (const step of SOLIDES_STEPS) {
    const field = step.fields.find((f) => f.id === fieldId);
    if (field?.options?.length) return pick(field.options);
  }
  throw new Error(`pickWizardOption: no options for ${fieldId}`);
}

function makeSolidesSlots(): Record<string, string> {
  const first = pick(FIRST_NAMES);
  const last = pick(LAST_NAMES);
  const tag = `${first}${last}${randomDigits(3)}`.toLowerCase();
  return {
    first_name: first,
    last_name: last,
    full_name: `${first} ${last}`,
    email: `${tag}@example.com`,
    phone: fakePhone(),
    cpf: fakeCpf(),
    birth_date: fakeBirthDate(),
    location: pick(CITIES),
    linkedin: `https://linkedin.com/in/${tag}`,
    github: `https://github.com/${tag}`,
    website: `https://${tag}.example.com`,
    salary_expectation: pick(['R$ 10.000', 'R$ 15.000', 'R$ 20.000']),
    work_authorization: pick(['Sim', 'Não']),
    sponsorship: pick(['Sim', 'Não']),
    disability_status: pick(['Sim', 'Não']),
    sex_at_birth: pickWizardOption('sexo'),
    ethnicity: pickWizardOption('raca'),
    sexual_orientation: pickWizardOption('orientacao'),
    gender: pickWizardOption('genero'),
    start_date: pick(START_DATES),
  };
}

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
        value: pick(OBSERVACOES),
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
  return { run, applyUrl, slots: makeSolidesSlots() };
}

/**
 * Synthetic profile photo for the wizard's file input - a valid 1x1 PNG,
 * far under the 2MB cap. Photos are sensitive PII: this is a generated
 * placeholder, never a real image. Specs attach it via setInputFiles to
 * simulate the human, since file inputs are deliberately human-owned.
 */
export const FAKE_PHOTO_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
