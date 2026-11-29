import fc from 'fast-check';
import { SEED_SKILL_GROUP_NAMES } from '../mocks/data';
import {
  applyLabelEdits,
  canonicalSkillName,
  cleanLabelMap,
  derivePortfolioSkillGroups,
  diffGroupRows,
  diffLabelEdits,
  diffSkillRows,
  findDuplicateGroupName,
  findDuplicateSkillName,
  type GroupRowDraft,
  isValidSkillGroupName,
  type LabelEdits,
  type LabelEntry,
  normalizeSkillGroupName,
  type SkillRowDraft,
  skillGroupDisplayName,
  skillNameKey,
  toGroupRowDrafts,
  toLabelEntries,
  toRowDrafts,
} from './skills';
import type { ExperienceEntry, ProjectEntry } from './types/portfolio';
import type {
  Skill,
  SkillGroupDefinition,
  SkillGroupLabels,
} from './types/skills';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: 1,
    name: 'React',
    group: 'frontend',
    labels: {},
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('skillNameKey', () => {
  it('normalizes case and whitespace like the backend', () => {
    expect(skillNameKey('  Ruby   on Rails ')).toBe('ruby on rails');
    expect(skillNameKey('REACT')).toBe(skillNameKey('react'));
  });
});

describe('canonicalSkillName', () => {
  const catalog = ['React', 'Ruby on Rails', 'Node.js'];

  it('returns the catalog spelling for case and whitespace variants', () => {
    expect(canonicalSkillName('  react ', catalog)).toBe('React');
    expect(canonicalSkillName('ruby   on RAILS', catalog)).toBe(
      'Ruby on Rails',
    );
    expect(canonicalSkillName('NODE.JS', catalog)).toBe('Node.js');
  });

  it('returns the trimmed input when nothing matches', () => {
    expect(canonicalSkillName('  Vue  ', catalog)).toBe('Vue');
    expect(canonicalSkillName('   ', catalog)).toBe('');
    expect(canonicalSkillName('React Native', catalog)).toBe('React Native');
  });
});

describe('derivePortfolioSkillGroups', () => {
  const GROUP_ORDER = SEED_SKILL_GROUP_NAMES;
  const catalog = [
    makeSkill({ id: 1, name: 'React', group: 'frontend' }),
    makeSkill({ id: 2, name: 'TypeScript', group: 'frontend' }),
    makeSkill({ id: 3, name: 'Node.js', group: 'backend' }),
    makeSkill({ id: 4, name: 'PostgreSQL', group: 'databases' }),
  ];

  it('groups cataloged bullet and project tags by category', () => {
    const experience: ExperienceEntry[] = [
      {
        company: 'Acme',
        role: 'Engineer',
        start: '2020-01',
        bullets: [
          { text: 'Built the app', skills: ['react', 'TypeScript', 'Vue'] },
          { text: 'Shipped the API', skills: ['React', 'PostgreSQL'] },
        ],
      },
    ];
    const projects: ProjectEntry[] = [
      {
        slug: 'api',
        title: 'API',
        summary: 'Backend service',
        technologies: ['node.js', 'TypeScript'],
      },
    ];

    expect(
      derivePortfolioSkillGroups(
        { experience, projects },
        catalog,
        GROUP_ORDER,
      ),
    ).toEqual([
      { category: 'frontend', items: ['React', 'TypeScript'] },
      { category: 'backend', items: ['Node.js'] },
      { category: 'databases', items: ['PostgreSQL'] },
    ]);
  });

  it('includes summary skills alongside bullet and project tags', () => {
    const result = derivePortfolioSkillGroups(
      {
        summarySkills: ['postgresql', 'Vue'],
        experience: [
          {
            company: 'Acme',
            role: 'Engineer',
            start: '2020-01',
            bullets: [{ text: 'Built the app', skills: ['React'] }],
          },
        ],
      },
      catalog,
      GROUP_ORDER,
    );
    expect(result).toEqual([
      { category: 'frontend', items: ['React'] },
      { category: 'databases', items: ['PostgreSQL'] },
    ]);
  });

  it('orders groups by the catalog order and unknown groups last', () => {
    const customCatalog = [
      makeSkill({ id: 5, name: 'dbt', group: 'data-engineering' }),
      makeSkill({ id: 1, name: 'React', group: 'frontend' }),
    ];
    const result = derivePortfolioSkillGroups(
      {
        experience: [
          {
            company: 'Acme',
            role: 'Engineer',
            start: '2020-01',
            bullets: [{ text: 'Did things', skills: ['dbt', 'React'] }],
          },
        ],
      },
      customCatalog,
      ['frontend', 'backend'],
    );
    expect(result.map((group) => group.category)).toEqual([
      'frontend',
      'data-engineering',
    ]);
  });

  it('returns no groups for empty content or unmatched tags', () => {
    expect(derivePortfolioSkillGroups({}, [], [])).toEqual([]);
    expect(
      derivePortfolioSkillGroups(
        {
          experience: [
            {
              company: 'Acme',
              role: 'Engineer',
              start: '2020-01',
              bullets: [{ text: 'Did things', skills: ['Vue', '  '] }],
            },
          ],
        },
        catalog,
        GROUP_ORDER,
      ),
    ).toEqual([]);
  });
});

describe('toRowDrafts', () => {
  it('maps skills to editable rows', () => {
    expect(toRowDrafts([makeSkill()])).toEqual([
      { id: 1, name: 'React', group: 'frontend' },
    ]);
  });
});

describe('diffSkillRows', () => {
  const original = [
    makeSkill({ id: 1, name: 'React', group: 'frontend' }),
    makeSkill({ id: 2, name: 'PostgreSQL', group: 'databases' }),
  ];

  it('returns no changes when rows match the server state', () => {
    expect(diffSkillRows(original, toRowDrafts(original))).toEqual({
      creates: [],
      updates: [],
      deletes: [],
    });
  });

  it('detects creates, updates, and deletes', () => {
    const rows: SkillRowDraft[] = [
      { id: 1, name: 'React', group: 'backend' },
      { id: null, name: 'Go', group: 'backend' },
    ];
    expect(diffSkillRows(original, rows)).toEqual({
      creates: [{ name: 'Go', group: 'backend' }],
      updates: [{ id: 1, patch: { group: 'backend' } }],
      deletes: [2],
    });
  });

  it('patches only the changed fields', () => {
    const rows: SkillRowDraft[] = [
      { id: 1, name: 'Preact', group: 'frontend' },
      { id: 2, name: 'PostgreSQL', group: 'databases' },
    ];
    expect(diffSkillRows(original, rows).updates).toEqual([
      { id: 1, patch: { name: 'Preact' } },
    ]);
  });

  it('ignores blank new rows and never deletes a row left blank', () => {
    const rows: SkillRowDraft[] = [
      { id: 1, name: '', group: 'frontend' },
      { id: null, name: '   ', group: 'backend' },
      { id: 2, name: 'PostgreSQL', group: 'databases' },
    ];
    expect(diffSkillRows(original, rows)).toEqual({
      creates: [],
      updates: [],
      deletes: [],
    });
  });

  it('trims names before comparing and creating', () => {
    const rows: SkillRowDraft[] = [
      { id: 1, name: '  React  ', group: 'frontend' },
      { id: 2, name: 'PostgreSQL', group: 'databases' },
      { id: null, name: '  Kafka  ', group: 'distributed' },
    ];
    const changes = diffSkillRows(original, rows);
    expect(changes.updates).toEqual([]);
    expect(changes.creates).toEqual([{ name: 'Kafka', group: 'distributed' }]);
  });
});

describe('findDuplicateSkillName', () => {
  it('detects duplicates ignoring case and whitespace', () => {
    const rows: SkillRowDraft[] = [
      { id: 1, name: 'React', group: 'frontend' },
      { id: null, name: '  react ', group: 'backend' },
    ];
    expect(findDuplicateSkillName(rows)).toBe('react');
  });

  it('returns null for unique names and skips blanks', () => {
    const rows: SkillRowDraft[] = [
      { id: 1, name: 'React', group: 'frontend' },
      { id: null, name: '', group: 'backend' },
      { id: null, name: '   ', group: 'backend' },
    ];
    expect(findDuplicateSkillName(rows)).toBeNull();
  });
});

describe('cleanLabelMap', () => {
  it('trims values and drops blank locales', () => {
    expect(
      cleanLabelMap({ en: '  React ', 'pt-BR': '   ', fr: 'React.js' }),
    ).toEqual({ en: 'React', fr: 'React.js' });
  });
});

describe('toLabelEntries', () => {
  it('builds skill rows plus one row per catalog group', () => {
    const skills = [makeSkill({ id: 7, labels: { en: 'React' } })];
    const groupLabels: SkillGroupLabels[] = [
      { group: 'frontend', labels: { 'pt-BR': 'Front-end' } },
    ];
    const entries = toLabelEntries(skills, groupLabels, SEED_SKILL_GROUP_NAMES);
    expect(entries).toHaveLength(7);
    expect(entries[0]).toEqual({
      kind: 'skill',
      skillId: 7,
      name: 'React',
      group: 'frontend',
      labels: { en: 'React' },
    });
    const frontend = entries.find(
      (entry) => entry.kind === 'group' && entry.group === 'frontend',
    );
    expect(frontend?.labels).toEqual({ 'pt-BR': 'Front-end' });
    const backend = entries.find(
      (entry) => entry.kind === 'group' && entry.group === 'backend',
    );
    expect(backend?.labels).toEqual({});
  });
});

describe('applyLabelEdits', () => {
  it('overlays edits on server entries without mutating them', () => {
    const entries = toLabelEntries([makeSkill()], [], ['frontend']);
    const skill = entries[0];
    if (skill?.kind !== 'skill') throw new Error('expected skill row');
    const rows = applyLabelEdits(entries, {
      'skill:1': { en: 'React.js' },
    });
    expect(rows[0]?.labels).toEqual({ en: 'React.js' });
    expect(skill.labels).toEqual({});
  });
});

describe('diffLabelEdits', () => {
  const entries: LabelEntry[] = [
    {
      kind: 'skill',
      skillId: 1,
      name: 'React',
      group: 'frontend',
      labels: { en: 'React', 'pt-BR': 'React' },
    },
    { kind: 'group', group: 'frontend', labels: {} },
    { kind: 'group', group: 'backend', labels: { en: 'Backend' } },
  ];

  it('returns no changes for empty or reverted edits', () => {
    expect(diffLabelEdits(entries, {})).toEqual({
      skillUpdates: [],
      groupUpdates: [],
    });
    const edits: LabelEdits = {
      'skill:1': { en: ' React ', 'pt-BR': 'React' },
      'group:backend': { en: 'Backend' },
    };
    expect(diffLabelEdits(entries, edits)).toEqual({
      skillUpdates: [],
      groupUpdates: [],
    });
  });

  it('detects skill and group changes with cleaned maps', () => {
    const edits: LabelEdits = {
      'skill:1': { en: '  React.js ', 'pt-BR': '  ' },
      'group:frontend': { en: 'Front-end' },
      'group:missing': { en: 'Ignored' },
    };
    expect(diffLabelEdits(entries, edits)).toEqual({
      skillUpdates: [{ id: 1, labels: { en: 'React.js' } }],
      groupUpdates: [{ group: 'frontend', labels: { en: 'Front-end' } }],
    });
  });
});

describe('skillNameKey (property)', () => {
  it('is idempotent for arbitrary names', () => {
    fc.assert(
      fc.property(fc.string(), (name) => {
        expect(skillNameKey(skillNameKey(name))).toBe(skillNameKey(name));
      }),
    );
  });

  it('always returns a trimmed, single-spaced, lowercase key', () => {
    fc.assert(
      fc.property(fc.string(), (name) => {
        const key = skillNameKey(name);
        expect(key).toBe(key.trim());
        expect(key).toBe(key.toLowerCase());
        expect(key.includes('  ')).toBe(false);
      }),
    );
  });
});

describe('skill group names', () => {
  it('normalizes and validates slug names like the backend', () => {
    expect(normalizeSkillGroupName('  Data-Engineering ')).toBe(
      'data-engineering',
    );
    expect(isValidSkillGroupName('data-engineering')).toBe(true);
    expect(isValidSkillGroupName('data engineering')).toBe(false);
    expect(isValidSkillGroupName('Data')).toBe(false);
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
    expect(skillGroupDisplayName('data-engineering', labels, 'en')).toBe(
      'Data engineering',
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
      creates: [{ name: 'data-engineering' }],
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
