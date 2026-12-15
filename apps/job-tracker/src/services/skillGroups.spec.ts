import {
  diffGroupRows,
  findDuplicateGroupName,
  type GroupRowDraft,
  isValidSkillGroupName,
  normalizeSkillGroupName,
  skillGroupDisplayName,
  toGroupRowDrafts,
} from './skillGroups';
import type { SkillGroupDefinition, SkillGroupLabels } from './types/skills';

const DATA_GROUP = 'data-engineering';

describe('skill group names', () => {
  it('normalizes and validates slug names like the backend', () => {
    expect(normalizeSkillGroupName('  Data-Engineering ')).toBe(DATA_GROUP);
    expect(isValidSkillGroupName(DATA_GROUP)).toBe(true);
    expect(isValidSkillGroupName('data engineering')).toBe(false);
    expect(isValidSkillGroupName('Data')).toBe(false);
    expect(isValidSkillGroupName('a'.repeat(50))).toBe(true);
    expect(isValidSkillGroupName('a'.repeat(51))).toBe(false);
  });
});

describe('skillGroupDisplayName', () => {
  const labels: SkillGroupLabels[] = [
    { group: 'frontend', labels: { en: 'Frontend', 'pt-BR': 'Front-end' } },
    { group: 'cloud', labels: { 'pt-BR': 'Nuvem' } },
  ];

  it('prefers the requested locale, then en, then a humanized slug', () => {
    expect(skillGroupDisplayName('frontend', labels, 'pt-BR')).toBe(
      'Front-end',
    );
    expect(skillGroupDisplayName('frontend', labels, 'en')).toBe('Frontend');
    expect(skillGroupDisplayName('cloud', labels, 'en')).toBe('Cloud');
    expect(skillGroupDisplayName('cloud', labels, 'pt-BR')).toBe('Nuvem');
    expect(skillGroupDisplayName(DATA_GROUP, labels, 'en')).toBe(
      'Data engineering',
    );
  });

  it('treats a blank stored label as missing and humanizes the slug', () => {
    const blankLabels: SkillGroupLabels[] = [
      { group: 'frontend', labels: { en: '   ' } },
    ];
    expect(skillGroupDisplayName('frontend', blankLabels, 'en')).toBe(
      'Frontend',
    );
  });
});

const makeGroup = (
  name: string,
  position: number,
  skillCount = 0,
): SkillGroupDefinition => ({
  name,
  position,
  skillCount,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
});

describe('group rows', () => {
  it('maps catalog groups to editable rows', () => {
    expect(toGroupRowDrafts([makeGroup('frontend', 0, 3)])).toEqual([
      { original: 'frontend', name: 'frontend', skillCount: 3 },
    ]);
  });

  it('diffs creates, renames, and deletes by original slug', () => {
    const original = [makeGroup('frontend', 0), makeGroup('backend', 1)];
    const rows: GroupRowDraft[] = [
      { original: 'frontend', name: 'ui', skillCount: 0 },
      { original: null, name: ' Data-Engineering ', skillCount: 0 },
      { original: null, name: '   ', skillCount: 0 },
    ];
    expect(diffGroupRows(original, rows)).toEqual({
      creates: [{ name: DATA_GROUP }],
      renames: [{ from: 'frontend', to: 'ui' }],
      deletes: ['backend'],
    });
  });

  it('returns no changes when rows match the catalog', () => {
    const original = [makeGroup('frontend', 0)];
    expect(diffGroupRows(original, toGroupRowDrafts(original))).toEqual({
      creates: [],
      renames: [],
      deletes: [],
    });
  });

  it('detects duplicate names ignoring case and surrounding space', () => {
    const rows: GroupRowDraft[] = [
      { original: 'frontend', name: 'Frontend', skillCount: 0 },
      { original: null, name: ' frontend ', skillCount: 0 },
    ];
    expect(findDuplicateGroupName(rows)).toBe('frontend');
    expect(
      findDuplicateGroupName([
        { original: 'frontend', name: 'frontend', skillCount: 0 },
        { original: null, name: '  ', skillCount: 0 },
      ]),
    ).toBeNull();
  });
});
