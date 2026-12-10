import type { ApplyRun } from '../services/types/applyRun';
import { mockDb } from './mockState';

function isSolidesHost(host: string): boolean {
  return (
    host === 'vagas.solides.com.br' || host.endsWith('.vagas.solides.com.br')
  );
}

function solidesVacancyId(parsed: URL, segments: string[]): string | null {
  const vacancyId = segments[1];
  const valid =
    segments[0] === 'vaga' &&
    vacancyId !== undefined &&
    /^\d+$/.test(vacancyId);
  if (!isSolidesHost(parsed.hostname.toLowerCase()) || !valid) {
    return null;
  }
  return vacancyId;
}

/** Solides vaga page -> /curriculo wizard URL, or null when unparseable. */
function solidesCurriculoUrl(jobUrl: string): string | null {
  try {
    const parsed = new URL(jobUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const vacancyId = solidesVacancyId(parsed, segments);
    if (vacancyId !== null) {
      return `https://perfil.vagas.solides.com.br/curriculo?vacancyId=${vacancyId}`;
    }
  } catch {
    // Fall through to the job URL.
  }
  return null;
}

/** Mirrors backend `apply_url_for`: Solides vaga pages -> /curriculo wizard. */
export function mockApplyUrl(run: ApplyRun): string {
  const job = mockDb.jobs.find((j) => j.id === run.jobId);
  const jobUrl = job?.url ?? '';
  if (run.provider === 'solides') {
    const curriculo = solidesCurriculoUrl(jobUrl);
    if (curriculo !== null) return curriculo;
  }
  return jobUrl;
}

/** Flat canonical-slot map for the copy-paste view (non-file answers). */
export function mockFillSlots(run: ApplyRun): Record<string, string> {
  const slots: Record<string, string> = {};
  for (const field of run.formFields) {
    if (field.kind === 'file') continue;
    const answer = run.proposedAnswers[field.key];
    if (answer !== undefined && answer.value.trim() !== '') {
      slots[field.key] = answer.value;
    }
  }
  return slots;
}
