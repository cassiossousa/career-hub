import type { ApplicationEventKind } from '../services/types/application';
import type {
  ApplyRun,
  ApplyRunReview,
  ProposedAnswer,
} from '../services/types/applyRun';
import { markApplyRunSubmitted, replaceApplyRun } from './mockApplyDrain';
import { approveApplyRun, editApplyRun } from './mockApplyReview';
import { conflictJson } from './mockShared';
import { mockDb, pushAppEvent } from './mockState';

interface ApplyRunTransition {
  run: ApplyRun;
  allowed: readonly ApplyRun['status'][];
  message: string;
  patch: Partial<ApplyRun>;
  event?: { kind: ApplicationEventKind; payload?: Record<string, unknown> };
}

function transitionApplyRun(
  transition: ApplyRunTransition,
): ApplyRun | Response {
  const { run, allowed, message, patch, event } = transition;
  if (!allowed.includes(run.status)) {
    return conflictJson('invalid_transition', message);
  }
  if (event !== undefined) {
    pushAppEvent(run.applicationId, event.kind, {
      run_id: run.id,
      ...event.payload,
    });
  }
  return { ...run, ...patch, updatedAt: new Date().toISOString() };
}

/** Mirrors the backend `fill_with_extension` review action. */
function requestExtensionFill(run: ApplyRun): ApplyRun | Response {
  return transitionApplyRun({
    run,
    allowed: ['ready_for_review', 'needs_human'],
    message: 'Run is not ready for extension fill',
    patch: { status: 'awaiting_fill' },
    event: { kind: 'apply_fill_requested' },
  });
}

function rejectApplyRun(run: ApplyRun): ApplyRun | Response {
  return transitionApplyRun({
    run,
    allowed: ['ready_for_review', 'needs_human'],
    message: 'Run cannot be rejected',
    patch: { status: 'skipped' },
    event: { kind: 'apply_rejected' },
  });
}

function retryApplyRun(run: ApplyRun): ApplyRun | Response {
  return transitionApplyRun({
    run,
    allowed: ['failed', 'needs_human'],
    message: 'Run cannot be retried',
    patch: { status: 'queued', error: null },
  });
}

// Backend accepts manual submit from `approved` and `filled` (ADR 0032).
function markSubmittedForReview(run: ApplyRun): ApplyRun | Response {
  if (run.status !== 'approved' && run.status !== 'filled') {
    return conflictJson('invalid_transition', 'Run is not approved');
  }
  return markApplyRunSubmitted(run, new Date().toISOString());
}

function nextRunForReview(
  run: ApplyRun,
  body: ApplyRunReview,
): ApplyRun | Response {
  switch (body.action) {
    case 'approve':
      return approveApplyRun(run, new Date().toISOString());
    case 'fill_with_extension':
      return requestExtensionFill(run);
    case 'mark_submitted':
      return markSubmittedForReview(run);
    case 'reject':
      return rejectApplyRun(run);
    case 'retry':
      return retryApplyRun(run);
    default:
      return editApplyRun(run, body.answers, new Date().toISOString());
  }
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

function redraftAnswer(answer: ProposedAnswer): ProposedAnswer {
  if (answer.source !== 'ai') return answer;
  mockDb.redraftSeq += 1;
  const value =
    REDRAFT_TEXTS[mockDb.redraftSeq % REDRAFT_TEXTS.length] ??
    REDRAFT_TEXTS[0] ??
    '';
  return { ...answer, value, confidence: 0.6 };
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
  const next = nextRunForReview(run, body);
  if (next instanceof Response) return next;
  replaceApplyRun(next);
  return next;
}
