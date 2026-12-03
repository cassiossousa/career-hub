import type {
  ApplyRun,
  ApplyRunReview,
  ProposedAnswer,
} from '../services/types/applyRun';
import { markApplyRunSubmitted } from './mockApplyDrain';
import { approveApplyRun, editApplyRun } from './mockApplyReview';
import { conflictJson } from './mockShared';
import { mockDb, pushAppEvent } from './mockState';

function markSubmittedForReview(
  run: ApplyRun,
  now: string,
): ApplyRun | Response {
  // Backend accepts manual submit from `approved` and `filled` (ADR 0032).
  if (run.status !== 'approved' && run.status !== 'filled') {
    return conflictJson('invalid_transition', 'Run is not approved');
  }
  return markApplyRunSubmitted(run, now);
}

/** Mirrors the backend `fill_with_extension` review action. */
function requestExtensionFill(run: ApplyRun, now: string): ApplyRun | Response {
  if (run.status !== 'ready_for_review') {
    return conflictJson('invalid_transition', 'Run is not ready for review');
  }
  pushAppEvent(run.applicationId, 'apply_fill_requested', { run_id: run.id });
  return { ...run, status: 'awaiting_fill', updatedAt: now };
}

function rejectApplyRun(run: ApplyRun, now: string): ApplyRun | Response {
  if (run.status !== 'ready_for_review' && run.status !== 'needs_human') {
    return conflictJson('invalid_transition', 'Run cannot be rejected');
  }
  pushAppEvent(run.applicationId, 'apply_rejected', { run_id: run.id });
  return { ...run, status: 'skipped', updatedAt: now };
}

function retryApplyRun(run: ApplyRun, now: string): ApplyRun | Response {
  if (run.status !== 'failed' && run.status !== 'needs_human') {
    return conflictJson('invalid_transition', 'Run cannot be retried');
  }
  return { ...run, status: 'queued', error: null, updatedAt: now };
}

function rejectOrRetryRun(
  run: ApplyRun,
  body: ApplyRunReview,
  now: string,
): ApplyRun | Response | undefined {
  if (body.action === 'reject') return rejectApplyRun(run, now);
  if (body.action === 'retry') return retryApplyRun(run, now);
  return undefined;
}

function nextRunForReview(
  run: ApplyRun,
  body: ApplyRunReview,
  now: string,
): ApplyRun | Response {
  if (body.action === 'approve') return approveApplyRun(run, now);
  if (body.action === 'fill_with_extension') {
    return requestExtensionFill(run, now);
  }
  if (body.action === 'mark_submitted') return markSubmittedForReview(run, now);
  const terminal = rejectOrRetryRun(run, body, now);
  if (terminal !== undefined) return terminal;
  return editApplyRun(run, body.answers, now);
}

const REDRAFT_TEXTS = [
  'I am excited about this opportunity and would love to contribute my experience to the team.',
  'This role aligns closely with my background, and I am eager to bring my skills to your company.',
  'I believe my experience makes me a strong fit, and I would welcome the chance to discuss it further.',
];

function isRedraftableRun(run: ApplyRun): boolean {
  return (
    run.status === 'ready_for_review' ||
    (run.status === 'needs_human' && run.formFields.length > 0)
  );
}

function redraftText(): string {
  mockDb.redraftSeq += 1;
  return (
    REDRAFT_TEXTS[mockDb.redraftSeq % REDRAFT_TEXTS.length] ??
    REDRAFT_TEXTS[0] ??
    ''
  );
}

function redraftAnswer(answer: ProposedAnswer): ProposedAnswer {
  if (answer.source !== 'ai') return answer;
  return { ...answer, value: redraftText(), confidence: 0.6 };
}

export function redraftApplyRun(
  run: ApplyRun,
  now: string,
  fieldKey: string | undefined,
): ApplyRun | Response {
  if (!isRedraftableRun(run)) {
    return conflictJson('invalid_transition', 'Run cannot be redrafted');
  }
  const answers = { ...run.proposedAnswers };
  const keys = fieldKey === undefined ? Object.keys(answers) : [fieldKey];
  for (const key of keys) {
    const answer = answers[key];
    if (answer !== undefined) {
      answers[key] = redraftAnswer(answer);
    }
  }
  return { ...run, proposedAnswers: answers, updatedAt: now };
}

export function applyRunReview(
  run: ApplyRun,
  body: ApplyRunReview,
): ApplyRun | Response {
  const next = nextRunForReview(run, body, new Date().toISOString());
  if (next instanceof Response) return next;
  mockDb.applyRuns = mockDb.applyRuns.map((r) => (r.id === run.id ? next : r));
  return next;
}
