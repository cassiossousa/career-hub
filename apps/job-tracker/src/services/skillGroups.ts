import type {
  SkillGroupCreate,
  SkillGroupDefinition,
  SkillGroupLabels,
} from './types/skills';

/** Mirrors the backend slug rule for skill-group names. */
const SKILL_GROUP_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKILL_GROUP_NAME_MAX_LENGTH = 50;

/** Normalizes a typed group name the way the API cleaner does (minus slug check). */
export function normalizeSkillGroupName(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidSkillGroupName(name: string): boolean {
  return (
    name.length <= SKILL_GROUP_NAME_MAX_LENGTH &&
    SKILL_GROUP_NAME_PATTERN.test(name)
  );
}

/** "data-engineering" -> "Data engineering" for label-less display. */
function humanizeSkillGroupName(group: string): string {
  const words = group.replace(/[-_]+/g, ' ').trim();
  return words === '' ? group : words.replace(/^./, (c) => c.toUpperCase());
}

/**
 * Display name for a group slug: the stored label for `locale`, then `en`,
 * then a humanized slug. Group labels are user-managed, so there is no
 * closed vocabulary to fall back to.
 */
export function skillGroupDisplayName(
  group: string,
  groupLabels: readonly SkillGroupLabels[],
  locale: string,
): string {
  const entry = groupLabels.find((candidate) => candidate.group === group);
  const label = entry?.labels[locale] ?? entry?.labels.en;
  return label !== undefined && label.trim() !== ''
    ? label
    : humanizeSkillGroupName(group);
}

/** Editable row in the groups table; `original` is null for new groups. */
export interface GroupRowDraft {
  original: string | null;
  name: string;
  skillCount: number;
}

export function toGroupRowDrafts(
  groups: readonly SkillGroupDefinition[],
): GroupRowDraft[] {
  return groups.map((group) => ({
    original: group.name,
    name: group.name,
    skillCount: group.skillCount,
  }));
}

export interface GroupChanges {
  creates: SkillGroupCreate[];
  renames: { from: string; to: string }[];
  deletes: string[];
}

/**
 * Diffs group draft rows against the catalog. Rows keep `original` so a
 * rename is PATCH old->new rather than delete+create; removed rows delete
 * by their original slug. Blank new rows are ignored; callers validate
 * persisted rows and slug syntax before diffing.
 */
export function diffGroupRows(
  original: readonly SkillGroupDefinition[],
  rows: readonly GroupRowDraft[],
): GroupChanges {
  const creates: SkillGroupCreate[] = [];
  const renames: { from: string; to: string }[] = [];
  const keptOriginals = new Set<string>();

  for (const row of rows) {
    const name = normalizeSkillGroupName(row.name);
    if (name === '') continue;
    if (row.original === null) {
      creates.push({ name });
      continue;
    }
    keptOriginals.add(row.original);
    if (name !== row.original) renames.push({ from: row.original, to: name });
  }

  const deletes = original
    .map((group) => group.name)
    .filter((name) => !keptOriginals.has(name));
  return { creates, renames, deletes };
}

/** First normalized duplicate group name across draft rows, or null. */
export function findDuplicateGroupName(
  rows: readonly GroupRowDraft[],
): string | null {
  const seen = new Set<string>();
  for (const row of rows) {
    const name = normalizeSkillGroupName(row.name);
    if (name === '') continue;
    if (seen.has(name)) return row.name.trim();
    seen.add(name);
  }
  return null;
}
