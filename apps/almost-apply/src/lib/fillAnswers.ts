import type { ActiveFill } from './api';
import { type DomField, fillField, matchSlot } from './fillEngine';
import type { FillFieldReport } from './types';

/** Resolve the value to write into a DOM field: canonical slot first,
 * then the run's form-field/proposed-answer fallback. */
function resolveFieldValue(field: DomField, active: ActiveFill): string | null {
  // The human-facing label wins; the machine id is only a fallback — ids
  // like "habilidade-nome" would otherwise hijack full_name.
  const slot =
    matchSlot(field.label) ??
    (field.key ? matchSlot(field.key) : null) ??
    matchSlot(`${field.label} ${field.key}`);
  if (slot) {
    const value = active.plan.slots[slot];
    if (value) return value;
  }
  // Fallback: the run's inspected/generic form fields carry proposed
  // answers keyed by canonical-ish keys; match on normalized label.
  const wanted = field.label.toLowerCase().replace(/[^a-z0-9]+/g, '');
  for (const formField of active.plan.run.formFields) {
    const answer = active.plan.run.proposedAnswers[formField.key];
    if (!answer?.value) continue;
    const candidates = [formField.key, formField.label].map((s) =>
      s.toLowerCase().replace(/[^a-z0-9]+/g, ''),
    );
    if (candidates.includes(wanted)) {
      return answer.value;
    }
  }
  return null;
}

/** Fill every field, accumulating per-field outcomes into the report lists. */
export async function fillFields(
  fields: DomField[],
  active: ActiveFill,
  filled: FillFieldReport[],
  missed: FillFieldReport[],
): Promise<void> {
  for (const field of fields) {
    const key = field.key || field.label.slice(0, 120);
    const label = field.label || key;
    const value = resolveFieldValue(field, active);
    if (value === null) {
      missed.push({ key, label, reason: 'no matching answer' });
      continue;
    }
    const outcome = await fillField(field, value);
    if (outcome === 'filled') {
      filled.push({ key, label });
    } else {
      missed.push({
        key,
        label,
        reason:
          outcome === 'skipped' ? 'could not match control' : 'fill error',
      });
    }
  }
}
