import type { ApplyRun } from '../services/types/applyRun';
import { notFoundJson } from './mockShared';
import { mockDb, pushAppEvent } from './mockState';
import { seedApplyRuns } from './seeds/seedApplyRuns';
import { genericApplyTemplate } from './seeds/seedApplyTemplate';

export const ACTIVE_APPLY_STATUSES: ReadonlySet<ApplyRun['status']> = new Set([
  'queued',
  'inspecting',
  'ready_for_review',
  'approved',
  'awaiting_fill',
  'filling',
  'filled',
  'needs_human',
]);

/** Mirrors the backend `_PROVIDER_HOSTS` host->provider detection. */
const APPLY_PROVIDER_HOSTS: ReadonlyArray<
  readonly [string, ApplyRun['provider']]
> = [
  ['greenhouse.io', 'greenhouse'],
  ['lever.co', 'lever'],
  ['ashbyhq.com', 'ashby'],
  ['workable.com', 'workable'],
  ['smartrecruiters.com', 'smartrecruiters'],
  ['vagas.solides.com.br', 'solides'],
];

/** Providers the mock ATS cannot inspect -> generic checklist (ADR 0037). */
const GENERIC_APPLY_PROVIDERS: ReadonlySet<ApplyRun['provider']> = new Set([
  'lever',
  'ashby',
  'smartrecruiters',
  'solides',
  'generic',
  'unknown',
]);

export function detectApplyProvider(url: string): ApplyRun['provider'] {
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return 'unknown';
  }
  for (const [suffix, provider] of APPLY_PROVIDER_HOSTS) {
    if (host === suffix || host.endsWith(`.${suffix}`)) return provider;
  }
  return 'unknown';
}

/** Simulates the apply worker draining the queue on read (demo mode). */
function inspectApplyRun(
  run: ApplyRun,
  template: ApplyRun,
  now: string,
): ApplyRun {
  const generic = GENERIC_APPLY_PROVIDERS.has(run.provider);
  const source = generic ? genericApplyTemplate : template;
  const inspected: ApplyRun = {
    ...run,
    status: 'ready_for_review',
    attempt: run.attempt + 1,
    formFields: source.formFields,
    proposedAnswers: { ...source.proposedAnswers },
    artifacts: { ...source.artifacts },
    result: generic ? { formSource: 'generic' } : null,
    updatedAt: now,
  };
  for (const name of Object.keys(inspected.artifacts)) {
    const canned = mockDb.applyArtifactTexts.get(`1:${name}`);
    if (canned !== undefined) {
      mockDb.applyArtifactTexts.set(`${inspected.id}:${name}`, canned);
    }
  }
  return inspected;
}

export function drainApplyRuns() {
  const template = seedApplyRuns[0];
  if (template === undefined) return;
  const now = new Date().toISOString();
  mockDb.applyRuns = mockDb.applyRuns.map((run) => {
    if (run.status === 'queued' || run.status === 'inspecting') {
      return inspectApplyRun(run, template, now);
    }
    // `approved` runs park: submission is manual (ADR 0032) - the mock
    // worker never advances them.
    return run;
  });
}

/** Mirrors the backend `mark_submitted` review action (no ATS call). */
export function markApplyRunSubmitted(run: ApplyRun, now: string): ApplyRun {
  const application = mockDb.applications.find(
    (a) => a.id === run.applicationId,
  );
  if (application !== undefined && application.status === 'saved') {
    application.status = 'applied';
    application.appliedAt = now.slice(0, 10);
    application.statusChangedAt = now;
    pushAppEvent(application.id, 'status_changed', {
      from: 'saved',
      to: 'applied',
    });
  }
  pushAppEvent(run.applicationId, 'apply_submitted', {
    run_id: run.id,
    via: 'manual',
  });
  return {
    ...run,
    status: 'submitted',
    submittedAt: now,
    result: { ...run.result, submittedBy: 'manual' },
    updatedAt: now,
  };
}

export function replaceApplyRun(run: ApplyRun) {
  mockDb.applyRuns = mockDb.applyRuns.map((r) => (r.id === run.id ? run : r));
}

export function findApplyRun(id: number): ApplyRun | Response {
  drainApplyRuns();
  const run = mockDb.applyRuns.find((r) => r.id === id);
  return run ?? notFoundJson('Apply run not found');
}
