import {
  diffFactRows,
  FACT_ROW_ERRORS,
  type FactRowError,
  findFactRowError,
  isValidFactKey,
  normalizeFactKey,
  toFactRowDrafts,
} from './facts';
import type { ProfileFact } from './types/facts';

const fact = (key: string, value = 'yes'): ProfileFact => ({
  key,
  category: 'preferences',
  value,
  sensitivity: 'normal',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
});

const buildRow = (key: string, value: string, isNew: boolean) => ({
  key,
  category: 'preferences' as const,
  value,
  sensitivity: 'normal' as const,
  isNew,
});

const factRow = (
  overrides: Partial<Parameters<typeof diffFactRows>[1][number]>,
) => ({
  key: 'email',
  category: 'preferences' as const,
  value: 'a@b.c',
  sensitivity: 'normal' as const,
  isNew: false,
  ...overrides,
});

describe('normalizeFactKey / isValidFactKey', () => {
  it('trims and lowercases keys', () => {
    expect(normalizeFactKey('  Work_Auth ')).toBe('work_auth');
  });

  it('accepts backend-shaped slugs and rejects the rest', () => {
    expect(isValidFactKey('work_authorization')).toBe(true);
    expect(isValidFactKey('a1_')).toBe(true);
    expect(isValidFactKey('1abc')).toBe(false);
    expect(isValidFactKey('Has-Dash')).toBe(false);
    expect(isValidFactKey('has space')).toBe(false);
    expect(isValidFactKey('')).toBe(false);
  });

  it('enforces the key length limit at the boundary', () => {
    expect(isValidFactKey('a'.repeat(64))).toBe(true);
    expect(isValidFactKey('a'.repeat(65))).toBe(false);
  });
});

describe('toFactRowDrafts', () => {
  it('maps facts to editable rows', () => {
    const rows = toFactRowDrafts([fact('email', 'a@b.c')]);
    expect(rows).toEqual([
      {
        key: 'email',
        category: 'preferences',
        value: 'a@b.c',
        sensitivity: 'normal',
        isNew: false,
      },
    ]);
  });
});

describe('findFactRowError', () => {
  const base = {
    category: 'identity' as const,
    value: 'x',
    sensitivity: 'normal' as const,
    isNew: true,
  };

  it('returns null for untouched blank rows and valid rows', () => {
    expect(findFactRowError([{ ...base, key: '', value: '' }])).toBeNull();
    expect(findFactRowError([{ ...base, key: 'ok_key' }])).toBeNull();
  });

  it('flags value without key, bad keys, duplicates and empty values', () => {
    expect(findFactRowError([{ ...base, key: '', value: 'x' }])).toBe(
      'keyRequired',
    );
    expect(findFactRowError([{ ...base, key: 'Bad Key' }])).toBe('invalidKey');
    expect(
      findFactRowError([
        { ...base, key: 'dup' },
        { ...base, key: 'DUP' },
      ]),
    ).toBe('duplicateKey');
    expect(findFactRowError([{ ...base, key: 'k', value: '  ' }])).toBe(
      'valueRequired',
    );
  });

  it('can produce every declared row error', () => {
    const rowsFor: Record<
      FactRowError,
      Parameters<typeof findFactRowError>[0]
    > = {
      keyRequired: [{ ...base, key: '', value: 'x' }],
      invalidKey: [{ ...base, key: 'Bad Key' }],
      duplicateKey: [
        { ...base, key: 'dup' },
        { ...base, key: 'DUP' },
      ],
      valueRequired: [{ ...base, key: 'k', value: '  ' }],
    };
    for (const error of FACT_ROW_ERRORS) {
      expect(findFactRowError(rowsFor[error])).toBe(error);
    }
  });
});

describe('diffFactRows', () => {
  it('produces no changes for an untouched draft', () => {
    const facts = [fact('email', 'a@b.c')];
    expect(diffFactRows(facts, toFactRowDrafts(facts))).toEqual({
      upserts: [],
      deletes: [],
    });
  });

  it('upserts new and changed rows and deletes removed ones', () => {
    const facts = [fact('email', 'a@b.c'), fact('phone', '123')];
    const rows = [
      {
        key: 'email',
        category: 'preferences' as const,
        value: 'new@b.c',
        sensitivity: 'normal' as const,
        isNew: false,
      },
      {
        key: 'linkedin_url',
        category: 'links' as const,
        value: 'https://x',
        sensitivity: 'normal' as const,
        isNew: true,
      },
    ];
    const changes = diffFactRows(facts, rows);
    expect(changes.deletes).toEqual(['phone']);
    expect(changes.upserts).toEqual([
      {
        key: 'email',
        fact: {
          category: 'preferences',
          value: 'new@b.c',
          sensitivity: 'normal',
        },
      },
      {
        key: 'linkedin_url',
        fact: {
          category: 'links',
          value: 'https://x',
          sensitivity: 'normal',
        },
      },
    ]);
  });

  it('normalizes keys so casing/whitespace edits upsert the same fact', () => {
    const facts = [fact('email', 'a@b.c')];
    const rows = [
      {
        key: '  EMAIL ',
        category: 'preferences' as const,
        value: 'a@b.c',
        sensitivity: 'normal' as const,
        isNew: false,
      },
    ];
    const changes = diffFactRows(facts, rows);
    expect(changes).toEqual({ deletes: [], upserts: [] });
  });

  it('ignores rows with blank key and blank value', () => {
    const facts = [fact('email', 'a@b.c')];
    const rows = [buildRow('email', 'a@b.c', false), buildRow('', '', true)];
    const changes = diffFactRows(facts, rows);
    expect(changes).toEqual({ deletes: [], upserts: [] });
  });

  it('deletes original fact when row has blank key with value', () => {
    const facts = [fact('email', 'a@b.c')];
    const rows = [buildRow('', 'some value', true)];
    const changes = diffFactRows(facts, rows);
    // The blank key row is ignored, but the original email is deleted since it's not in rows
    expect(changes.deletes).toEqual(['email']);
    expect(changes.upserts).toEqual([]);
  });
});

describe('diffFactRows rowChanged fields', () => {
  it('upserts when only category or sensitivity changes', () => {
    const changes = diffFactRows(
      [fact('email', 'a@b.c')],
      [factRow({ category: 'identity', sensitivity: 'pii' })],
    );
    expect(changes.upserts).toEqual([
      {
        key: 'email',
        fact: {
          category: 'identity',
          value: 'a@b.c',
          sensitivity: 'pii',
        },
      },
    ]);
    expect(changes.deletes).toEqual([]);
  });

  it('does not upsert when only value whitespace differs', () => {
    const changes = diffFactRows(
      [fact('email', 'a@b.c')],
      [factRow({ value: '  a@b.c  ' })],
    );
    expect(changes).toEqual({ upserts: [], deletes: [] });
  });

  it('trims whitespace from upserted values', () => {
    const changes = diffFactRows([], [factRow({ value: '  a@b.c  ' })]);
    expect(changes.upserts).toEqual([
      {
        key: 'email',
        fact: {
          category: 'preferences',
          value: 'a@b.c',
          sensitivity: 'normal',
        },
      },
    ]);
  });

  it('still diffs a keyed row whose value is empty', () => {
    const changes = diffFactRows([], [factRow({ value: '' })]);
    expect(changes.upserts).toEqual([
      {
        key: 'email',
        fact: {
          category: 'preferences',
          value: '',
          sensitivity: 'normal',
        },
      },
    ]);
  });
});
