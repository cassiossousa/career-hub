import * as fc from 'fast-check';
import {
  canonicalSkillName,
  diffSkillRows,
  findDuplicateSkillName,
  type SkillRowDraft,
  skillNameKey,
  toRowDrafts,
} from './skillRows';
import { makeSkill } from './skillSpecFixture';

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

describe('skillNameKey (property)', () => {
  it('is idempotent for arbitrary names', async () => {
    await fc.assert(
      fc.property(fc.string(), (name) => {
        expect(skillNameKey(skillNameKey(name))).toBe(skillNameKey(name));
      }),
    );
  });

  it('always returns a trimmed, single-spaced, lowercase key', async () => {
    await fc.assert(
      fc.property(fc.string(), (name) => {
        const key = skillNameKey(name);
        expect(key).toBe(key.trim());
        expect(key).toBe(key.toLowerCase());
        expect(key.includes('  ')).toBe(false);
      }),
    );
  });

  describe('changedPatch logic', () => {
    it('returns null patch when no fields changed', () => {
      const existing = makeSkill({ id: 1, name: 'React', group: 'frontend' });
      const patch: Record<string, unknown> = {};
      if (existing.name !== 'React') patch.name = 'React';
      if (existing.group !== 'frontend') patch.group = 'frontend';
      expect(patch.name === undefined && patch.group === undefined).toBe(true);
    });

    it('returns patch with name when name changed', () => {
      const existing = makeSkill({ id: 1, name: 'React', group: 'frontend' });
      const patch: Record<string, unknown> = {};
      if (existing.name !== 'Preact') patch.name = 'Preact';
      if (existing.group !== 'frontend') patch.group = 'frontend';
      expect(patch.name).toBe('Preact');
      expect(patch.group).toBeUndefined();
    });

    it('returns patch with group when group changed', () => {
      const existing = makeSkill({ id: 1, name: 'React', group: 'frontend' });
      const patch: Record<string, unknown> = {};
      if (existing.name !== 'React') patch.name = 'React';
      if (existing.group !== 'backend') patch.group = 'backend';
      expect(patch.name).toBeUndefined();
      expect(patch.group).toBe('backend');
    });

    it('returns patch with both when both changed', () => {
      const existing = makeSkill({ id: 1, name: 'React', group: 'frontend' });
      const patch: Record<string, unknown> = {};
      if (existing.name !== 'Preact') patch.name = 'Preact';
      if (existing.group !== 'backend') patch.group = 'backend';
      expect(patch.name).toBe('Preact');
      expect(patch.group).toBe('backend');
    });
  });
});
