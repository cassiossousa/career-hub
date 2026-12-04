import type { ActiveFill } from '../api/activeFill';
import type { ApplyRun, FillFieldReport } from '../api/types';
import { type FillGrant, isBoundaryControl } from '../boards/boundary';
import { fillField } from './actions';
import type { DomField } from './fields';
import { matchSlot } from './slots';

type FormField = ApplyRun['formFields'][number];

function normalizeKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function matchSlotIfPresent(text: string): string | null {
  return text ? matchSlot(text) : null;
}

/** Canonical slot for a DOM field: human-facing label first, machine key
 * only as fallback - ids like "habilidade-nome" would otherwise hijack
 * full_name. */
function slotForField(field: DomField): string | null {
  return (
    matchSlot(field.label) ??
    matchSlotIfPresent(field.key) ??
    matchSlot(`${field.label} ${field.key}`)
  );
}

function slotAnswer(slot: string | null, active: ActiveFill): string | null {
  if (!slot) return null;
  const answer = active.plan.slots[slot];
  return answer ? answer : null;
}

function formFieldMatches(formField: FormField, wanted: string): boolean {
  return [formField.key, formField.label].some(
    (candidate) => normalizeKey(candidate) === wanted,
  );
}

/** Fallback: the run's inspected/generic form fields carry proposed
 * answers keyed by canonical-ish keys; match on normalized label. */
function proposedAnswer(field: DomField, active: ActiveFill): string | null {
  const wanted = normalizeKey(field.label);
  for (const formField of active.plan.run.formFields) {
    const answer = active.plan.run.proposedAnswers[formField.key];
    if (!answer?.value) continue;
    if (formFieldMatches(formField, wanted)) return answer.value;
  }
  return null;
}

/** Resolve the value to write into a DOM field: canonical slot first,
 * then the run's form-field/proposed-answer fallback. */
function resolveFieldValue(field: DomField, active: ActiveFill): string | null {
  return (
    slotAnswer(slotForField(field), active) ?? proposedAnswer(field, active)
  );
}

function reportKey(field: DomField): { key: string; label: string } {
  const key = field.key ? field.key : field.label.slice(0, 120);
  return { key, label: field.label ? field.label : key };
}

function missedReason(outcome: 'skipped' | 'failed' | 'blocked'): string {
  if (outcome === 'skipped') return 'could not match control';
  if (outcome === 'blocked') return 'no fill authorization';
  return 'fill error';
}

/** Everything a fill batch needs: the claim, the boundary grant, and the
 * two report lists outcomes accumulate into. Bundled to keep arity low. */
export interface FillRun {
  active: ActiveFill;
  grant: FillGrant;
  filled: FillFieldReport[];
  missed: FillFieldReport[];
}

async function fillOneField(field: DomField, run: FillRun): Promise<void> {
  const { active, grant, filled, missed } = run;
  const { key, label } = reportKey(field);
  // The submit-limit control itself is never a fill target.
  if (isBoundaryControl(grant.spec, field.element)) {
    missed.push({ key, label, reason: 'submit boundary' });
    return;
  }
  const value = resolveFieldValue(field, active);
  if (value === null) {
    missed.push({ key, label, reason: 'no matching answer' });
    return;
  }
  const outcome = await fillField(field, value, grant.permit);
  if (outcome === 'filled') {
    filled.push({ key, label });
    return;
  }
  missed.push({ key, label, reason: missedReason(outcome) });
}

/** Fill every field, accumulating per-field outcomes into the report lists. */
export async function fillFields(
  fields: DomField[],
  run: FillRun,
): Promise<void> {
  for (const field of fields) {
    await fillOneField(field, run);
  }
}
