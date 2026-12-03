import type { ActiveFill } from './api';
import type { DomField } from './domFields';
import { fillField } from './fieldActions';
import { matchSlot } from './slotMatching';
import type { ApplyRun, FillFieldReport } from './types';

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
  return active.plan.slots[slot] || null;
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
  const key = field.key || field.label.slice(0, 120);
  return { key, label: field.label || key };
}

function missedReason(outcome: 'skipped' | 'failed'): string {
  return outcome === 'skipped' ? 'could not match control' : 'fill error';
}

async function fillOneField(
  field: DomField,
  active: ActiveFill,
  filled: FillFieldReport[],
  missed: FillFieldReport[],
): Promise<void> {
  const { key, label } = reportKey(field);
  const value = resolveFieldValue(field, active);
  if (value === null) {
    missed.push({ key, label, reason: 'no matching answer' });
    return;
  }
  const outcome = await fillField(field, value);
  if (outcome === 'filled') {
    filled.push({ key, label });
    return;
  }
  missed.push({ key, label, reason: missedReason(outcome) });
}

/** Fill every field, accumulating per-field outcomes into the report lists. */
export async function fillFields(
  fields: DomField[],
  active: ActiveFill,
  filled: FillFieldReport[],
  missed: FillFieldReport[],
): Promise<void> {
  for (const field of fields) {
    await fillOneField(field, active, filled, missed);
  }
}
