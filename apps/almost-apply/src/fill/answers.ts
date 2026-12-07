import type { ActiveFill } from '../api/activeFill';
import type { FillFieldReport } from '../api/types';
import { type FillGrant, isBoundaryControl } from '../boards/boundary';
import { type FillOutcome, fillField, fillOptionGroup } from './actions';
import { type DomField, questionLabelForGroup } from './fields';
import { matchSlot } from './slots';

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

/** Fallback: the run's inspected/generic form fields carry proposed
 * answers keyed by canonical-ish keys; match on the field's label or its
 * raw control name (Lever `cards[{id}][field{n}]` keys equal DOM names). */
function proposedAnswer(field: DomField, active: ActiveFill): string | null {
  const wanted = new Set(
    [field.label, field.key]
      .map(normalizeKey)
      .filter((candidate) => candidate.length > 0),
  );
  for (const formField of active.plan.run.formFields) {
    const answer = active.plan.run.proposedAnswers[formField.key];
    if (!answer?.value) continue;
    if (
      [formField.key, formField.label].some((candidate) =>
        wanted.has(normalizeKey(candidate)),
      )
    ) {
      return answer.value;
    }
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

function recordOutcome(
  run: FillRun,
  outcome: FillOutcome,
  report: { key: string; label: string },
): void {
  if (outcome === 'filled') {
    run.filled.push(report);
    return;
  }
  run.missed.push({ ...report, reason: missedReason(outcome) });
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
  const { active, grant } = run;
  const { key, label } = reportKey(field);
  // The submit-limit control itself is never a fill target.
  if (isBoundaryControl(grant.spec, field.element)) {
    run.missed.push({ key, label, reason: 'submit boundary' });
    return;
  }
  const value = resolveFieldValue(field, active);
  if (value === null) {
    run.missed.push({ key, label, reason: 'no matching answer' });
    return;
  }
  const outcome = await fillField(field, value, grant.permit);
  recordOutcome(run, outcome, { key, label });
}

function groupName(field: DomField): string | null {
  if (field.kind !== 'radio' && field.kind !== 'checkbox') return null;
  return field.element.getAttribute('name');
}

function collectOptionGroups(fields: DomField[]): Map<string, DomField[]> {
  const groups = new Map<string, DomField[]>();
  for (const field of fields) {
    const name = groupName(field);
    if (!name) continue;
    const members = groups.get(name) ?? [];
    members.push(field);
    groups.set(name, members);
  }
  return groups;
}

/** Question text for the group: the container-level label (Lever
 * `.application-label`, fieldset legend) wins over the option's own
 * choice text. */
function groupQuestion(members: DomField[], fallback: string): string {
  const label = questionLabelForGroup(members.map((member) => member.element));
  return label === '' ? fallback : label;
}

/** The group's probe field resolves answers against the question label
 * and shared control name, not any single option's text. */
function groupAnswer(
  first: DomField,
  question: string,
  name: string,
  active: ActiveFill,
): string | null {
  const probe: DomField = {
    element: first.element,
    kind: first.kind,
    label: question,
    key: name,
  };
  return resolveFieldValue(probe, active);
}

/** Report identity for a group: shared control name as key (question
 * text fallback), question label as label (name fallback). */
function groupTarget(
  members: DomField[],
  first: DomField,
): { name: string; question: string; key: string; label: string } {
  const name = first.element.getAttribute('name') ?? '';
  const question = groupQuestion(members, first.label);
  return {
    name,
    question,
    key: name === '' ? question.slice(0, 120) : name,
    label: question === '' ? name : question,
  };
}

/** One report entry per option group: the question label, the shared
 * control name as key, and a single group-aware fill outcome. */
function fillGroup(members: DomField[], run: FillRun): void {
  const { active, grant } = run;
  const first = members[0];
  if (!first) return;
  const { name, question, key, label } = groupTarget(members, first);
  if (isBoundaryControl(grant.spec, first.element)) {
    run.missed.push({ key, label, reason: 'submit boundary' });
    return;
  }
  const value = groupAnswer(first, question, name, active);
  if (value === null) {
    run.missed.push({ key, label, reason: 'no matching answer' });
    return;
  }
  recordOutcome(run, fillOptionGroup(members, value, grant.permit), {
    key,
    label,
  });
}

type FieldWork =
  | { action: 'single'; field: DomField }
  | { action: 'group'; name: string; members: DomField[] }
  | { action: 'skip' };

/** Decide what one extracted field becomes: an individually filled
 * control, a once-per-name group fill, or nothing (group already done). */
function planField(
  field: DomField,
  groups: Map<string, DomField[]>,
  reported: Set<string>,
): FieldWork {
  const name = groupName(field);
  if (name === null) return { action: 'single', field };
  const members = groups.get(name);
  if (members === undefined || members.length <= 1) {
    return { action: 'single', field };
  }
  if (reported.has(name)) return { action: 'skip' };
  return { action: 'group', name, members };
}

/** Fill every field, accumulating per-field outcomes into the report lists.
 * Radio/checkbox inputs sharing a `name` collapse into one group fill so
 * the question - not each option label - drives answer resolution. */
export async function fillFields(
  fields: DomField[],
  run: FillRun,
): Promise<void> {
  const groups = collectOptionGroups(fields);
  const reported = new Set<string>();
  for (const field of fields) {
    const work = planField(field, groups, reported);
    if (work.action === 'skip') continue;
    if (work.action === 'single') {
      await fillOneField(work.field, run);
      continue;
    }
    reported.add(work.name);
    fillGroup(work.members, run);
  }
}
