import type { PortfolioContent, SkillGroup } from './types/portfolio';
import type {
  Skill,
  SkillCreate,
  SkillGroupCreate,
  SkillGroupDefinition,
  SkillGroupLabels,
  SkillPatch,
} from './types/skills';

/** Editable row in the skills table; `id` is null for not-yet-created rows. */
export interface SkillRowDraft {
  id: number | null;
  name: string;
  group: string;
}

/** Mirrors the backend `name_key`: casefolded, whitespace-collapsed name. */
export function skillNameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Canonical catalog spelling for `input`: returns the catalog name whose
 * normalized key matches, otherwise the trimmed input unchanged. Used by
 * skill pickers so free-typed values map back to catalog rows.
 */
export function canonicalSkillName(
  input: string,
  catalogNames: readonly string[],
): string {
  const trimmed = input.trim();
  const key = skillNameKey(trimmed);
  return catalogNames.find((name) => skillNameKey(name) === key) ?? trimmed;
}

export function toRowDrafts(skills: readonly Skill[]): SkillRowDraft[] {
  return skills.map((skill) => ({
    id: skill.id,
    name: skill.name,
    group: skill.group,
  }));
}

export interface SkillChanges {
  creates: SkillCreate[];
  updates: { id: number; patch: SkillPatch }[];
  deletes: number[];
}

/**
 * Diffs draft rows against the server catalog. Blank-name rows never create
 * or update; a persisted row keeps its id in `seenIds` even when blank so it
 * is not mistaken for a deletion.
 */
type RowChange =
  | { kind: 'create'; value: SkillCreate }
  | { kind: 'update'; id: number; patch: SkillPatch };

function changedPatch(
  existing: Skill | undefined,
  name: string,
  group: string,
): SkillPatch | null {
  if (existing === undefined) return null;
  const patch: SkillPatch = {};
  if (existing.name !== name) patch.name = name;
  if (existing.group !== group) patch.group = group;
  return patch.name === undefined && patch.group === undefined ? null : patch;
}

function classifyRow(
  row: SkillRowDraft,
  originalById: ReadonlyMap<number, Skill>,
): RowChange | null {
  const name = row.name.trim();
  if (name === '') return null;
  if (row.id === null) {
    return { kind: 'create', value: { name, group: row.group } };
  }
  const patch = changedPatch(originalById.get(row.id), name, row.group);
  return patch === null ? null : { kind: 'update', id: row.id, patch };
}

function collectRowChange(
  row: SkillRowDraft,
  originalById: Map<number, Skill>,
  creates: SkillCreate[],
  updates: { id: number; patch: SkillPatch }[],
): void {
  const change = classifyRow(row, originalById);
  if (change?.kind === 'create') {
    creates.push(change.value);
    return;
  }
  if (change?.kind === 'update') {
    updates.push({ id: change.id, patch: change.patch });
  }
}

export function diffSkillRows(
  original: readonly Skill[],
  rows: readonly SkillRowDraft[],
): SkillChanges {
  const originalById = new Map(original.map((skill) => [skill.id, skill]));
  const seenIds = new Set<number>();
  const creates: SkillCreate[] = [];
  const updates: { id: number; patch: SkillPatch }[] = [];

  for (const row of rows) {
    if (row.id !== null) seenIds.add(row.id);
    collectRowChange(row, originalById, creates, updates);
  }

  const deletes = original
    .filter((skill) => !seenIds.has(skill.id))
    .map((skill) => skill.id);
  return { creates, updates, deletes };
}

/** First normalized duplicate name across draft rows, or null. */
export function findDuplicateSkillName(
  rows: readonly SkillRowDraft[],
): string | null {
  const seen = new Set<string>();
  for (const row of rows) {
    const key = skillNameKey(row.name);
    if (key === '') continue;
    if (seen.has(key)) return row.name.trim();
    seen.add(key);
  }
  return null;
}

/**
 * Derives the portfolio Skills section from summary skills, experience
 * bullet tags, and project technologies. Only cataloged skills are grouped;
 * unmatched tags stay visible in their source fields but cannot be
 * categorized here. `groupOrder` is the catalog ordering (position); groups
 * missing from it sort last by name, mirroring the backend derivation.
 */
type PortfolioSkillContent = Pick<
  PortfolioContent,
  'summarySkills' | 'experience' | 'projects'
>;

function tagsOf<T>(
  list: readonly T[] | null | undefined,
  pick: (item: T) => readonly string[] | null | undefined,
): string[] {
  return (list ?? []).flatMap((item) => pick(item) ?? []);
}

function contentTags(content: PortfolioSkillContent): string[] {
  return [
    ...tagsOf(content.summarySkills, (tag) => [tag]),
    ...tagsOf(content.experience, (entry) =>
      (entry.bullets ?? []).flatMap((bullet) => bullet.skills ?? []),
    ),
    ...tagsOf(content.projects, (project) => project.technologies),
  ];
}

function collectCatalogTag(
  tag: string,
  catalogByKey: ReadonlyMap<string, Skill>,
  itemsByCategory: Map<string, Map<string, string>>,
): void {
  const key = skillNameKey(tag);
  if (key === '') return;
  const skill = catalogByKey.get(key);
  if (skill === undefined) return;
  const items = itemsByCategory.get(skill.group) ?? new Map<string, string>();
  if (!items.has(key)) items.set(key, skill.name);
  itemsByCategory.set(skill.group, items);
}

export function derivePortfolioSkillGroups(
  content: PortfolioSkillContent,
  catalog: readonly Skill[],
  groupOrder: readonly string[],
): SkillGroup[] {
  const catalogByKey = new Map(
    catalog.map((skill) => [skillNameKey(skill.name), skill] as const),
  );
  const itemsByCategory = new Map<string, Map<string, string>>();

  for (const tag of contentTags(content)) {
    collectCatalogTag(tag, catalogByKey, itemsByCategory);
  }

  const rank = (category: string) => {
    const index = groupOrder.indexOf(category);
    return index === -1 ? groupOrder.length : index;
  };
  return [...itemsByCategory.entries()]
    .filter(([, items]) => items.size > 0)
    .toSorted(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([category, items]) => ({
      category,
      items: [...items.values()].toSorted((a, b) =>
        skillNameKey(a).localeCompare(skillNameKey(b)),
      ),
    }));
}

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

/** Trims label values and drops blank locales (mirrors the backend cleaner). */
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
