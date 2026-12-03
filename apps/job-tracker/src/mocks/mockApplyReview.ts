import { HttpResponse } from 'msw';
import { missingRequiredFields } from '../services/applyReview';
import type { ApplyRun, ProposedAnswer } from '../services/types/applyRun';
import { conflictJson } from './mockShared';
import { pushAppEvent } from './mockState';

function applyReviewError(status: number, code: string, message: string) {
  return HttpResponse.json({ error: { code, message } }, { status });
}

function firstInvalidOptionKey(run: ApplyRun): string | null {
  for (const field of run.formFields) {
    const answer = run.proposedAnswers[field.key];
    if (field.options.length === 0 || answer === undefined) continue;
    const invalid = answer.value
      .split(',')
      .map((part) => part.trim())
      .filter((part) => !field.options.includes(part));
    if (invalid.length > 0) return field.key;
  }
  return null;
}

export function approveApplyRun(
  run: ApplyRun,
  now: string,
): ApplyRun | Response {
  if (run.status !== 'ready_for_review') {
    return conflictJson('invalid_transition', 'Run is not ready for review');
  }
  const missing = missingRequiredFields(run);
  if (missing.length > 0) {
    return applyReviewError(
      422,
      'validation_failed',
      `required fields unanswered: ${missing.map((f) => f.key).join(', ')}`,
    );
  }
  const invalidKey = firstInvalidOptionKey(run);
  if (invalidKey !== null) {
    return applyReviewError(
      422,
      'validation_failed',
      `answer for '${invalidKey}' is not one of the allowed options`,
    );
  }
  pushAppEvent(run.applicationId, 'apply_approved', { run_id: run.id });
  return { ...run, status: 'approved', updatedAt: now };
}

function collectAnswerEdits(
  run: ApplyRun,
  answers: Record<string, string>,
): Map<string, string> | Response {
  const known = new Set(run.formFields.map((f) => f.key));
  const edits = new Map<string, string>();
  for (const [key, value] of Object.entries(answers)) {
    if (!known.has(key)) {
      return applyReviewError(
        422,
        'validation_failed',
        `unknown form field '${key}'`,
      );
    }
    edits.set(key, value.trim());
  }
  return edits;
}

const manualAnswer = (value: string): ProposedAnswer => ({
  value,
  source: 'manual',
  confidence: 1,
});

function mergeExistingAnswers(
  run: ApplyRun,
  edits: Map<string, string>,
  proposedAnswers: Record<string, ProposedAnswer>,
) {
  for (const [key, answer] of Object.entries(run.proposedAnswers)) {
    const edit = edits.get(key);
    if (edit === '') continue;
    proposedAnswers[key] = edit === undefined ? answer : manualAnswer(edit);
  }
}

function mergeNewAnswers(
  run: ApplyRun,
  edits: Map<string, string>,
  proposedAnswers: Record<string, ProposedAnswer>,
) {
  for (const [key, edit] of edits) {
    if (edit !== '' && run.proposedAnswers[key] === undefined) {
      proposedAnswers[key] = manualAnswer(edit);
    }
  }
}

function mergeAnswerEdits(
  run: ApplyRun,
  edits: Map<string, string>,
): Record<string, ProposedAnswer> {
  const proposedAnswers: Record<string, ProposedAnswer> = {};
  mergeExistingAnswers(run, edits, proposedAnswers);
  mergeNewAnswers(run, edits, proposedAnswers);
  return proposedAnswers;
}

function isEditableApplyRun(run: ApplyRun, hadAnswers: boolean): boolean {
  return (
    run.status === 'ready_for_review' ||
    (run.status === 'needs_human' && hadAnswers)
  );
}

export function editApplyRun(
  run: ApplyRun,
  answers: Record<string, string> | null | undefined,
  now: string,
): ApplyRun | Response {
  const hadAnswers = answers !== undefined && answers !== null;
  if (!isEditableApplyRun(run, hadAnswers)) {
    return conflictJson('invalid_transition', 'Run cannot be edited');
  }
  const edits = collectAnswerEdits(run, answers ?? {});
  if (edits instanceof Response) return edits;
  return {
    ...run,
    status: hadAnswers ? 'ready_for_review' : run.status,
    proposedAnswers: mergeAnswerEdits(run, edits),
    error: null,
    updatedAt: now,
  };
}
