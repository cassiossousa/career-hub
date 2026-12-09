import type { Skill, SkillGroupLabels } from './types/skills';

/** Editable label row: either a catalog skill or a skill group. */
export type LabelEntry =
  | {
      kind: 'skill';
      skillId: number;
      name: string;
      group: string;
      labels: Record<string, string>;
    }
  | { kind: 'group'; group: string; labels: Record<string, string> };

/**
 * Trims label values and drops blank locales (mirrors the backend cleaner).
 * @public - exported for specs/e2e; used internally.
 */
export function cleanLabelMap(
  labels: Readonly<Record<string, string>>,
): Record<string, string> {
  const cleaned: Record<string, string> = {};
  for (const [locale, label] of Object.entries(labels)) {
    const value = label.trim();
    if (value !== '') cleaned[locale] = value;
  }
  return cleaned;
}

export function labelEntryKey(entry: LabelEntry): string {
  return entry.kind === 'skill'
    ? `skill:${entry.skillId}`
    : `group:${entry.group}`;
}

export function toLabelEntries(
  skills: readonly Skill[],
  groupLabels: readonly SkillGroupLabels[],
  groupNames: readonly string[],
): LabelEntry[] {
  const labelsByGroup = new Map(
    groupLabels.map((entry) => [entry.group, entry.labels]),
  );
  return [
    ...skills.map((skill) => ({
      kind: 'skill' as const,
      skillId: skill.id,
      name: skill.name,
      group: skill.group,
      labels: { ...skill.labels },
    })),
    ...groupNames.map((group) => ({
      kind: 'group' as const,
      group,
      labels: { ...labelsByGroup.get(group) },
    })),
  ];
}

/** Pending label edits keyed by `labelEntryKey`, values are full label maps. */
export type LabelEdits = Record<string, Record<string, string>>;

/** Merges pending edits over server entries for display. */
export function applyLabelEdits(
  entries: readonly LabelEntry[],
  edits: LabelEdits,
): LabelEntry[] {
  return entries.map((entry) => {
    const edit = edits[labelEntryKey(entry)];
    return edit === undefined ? entry : { ...entry, labels: { ...edit } };
  });
}

export interface LabelChanges {
  skillUpdates: { id: number; labels: Record<string, string> }[];
  groupUpdates: { group: string; labels: Record<string, string> }[];
}

function sameLabels(
  a: Readonly<Record<string, string>>,
  b: Readonly<Record<string, string>>,
): boolean {
  const left = cleanLabelMap(a);
  const right = cleanLabelMap(b);
  const leftKeys = Object.keys(left);
  return (
    leftKeys.length === Object.keys(right).length &&
    leftKeys.every((key) => left[key] === right[key])
  );
}

/**
 * Turns pending edits into API updates. Edits that match the server labels
 * (e.g. reverted changes) are skipped; blank labels are stripped so the API
 * sees a clean replace map.
 */
export function diffLabelEdits(
  entries: readonly LabelEntry[],
  edits: LabelEdits,
): LabelChanges {
  const byKey = new Map(entries.map((entry) => [labelEntryKey(entry), entry]));
  const skillUpdates: LabelChanges['skillUpdates'] = [];
  const groupUpdates: LabelChanges['groupUpdates'] = [];

  for (const [key, rawLabels] of Object.entries(edits)) {
    const entry = byKey.get(key);
    if (entry === undefined || sameLabels(entry.labels, rawLabels)) continue;
    const labels = cleanLabelMap(rawLabels);
    if (entry.kind === 'skill') {
      skillUpdates.push({ id: entry.skillId, labels });
    } else {
      groupUpdates.push({ group: entry.group, labels });
    }
  }
  return { skillUpdates, groupUpdates };
}
