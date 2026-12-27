import { renderHook } from '@testing-library/react';
import {
  emptyToNull,
  moveItemAt,
  parseDelimitedItems,
  patchItemAt,
  removeItemAt,
  setItemAt,
  useListKeys,
} from './entryEditorShared';

describe('parseDelimitedItems', () => {
  it('splits on commas, trims, and drops empty segments', () => {
    expect(parseDelimitedItems(' alpha, beta ,, gamma ')).toEqual([
      'alpha',
      'beta',
      'gamma',
    ]);
  });

  it('returns an empty list for blank input', () => {
    expect(parseDelimitedItems(' , ,')).toEqual([]);
  });
});

describe('moveItemAt', () => {
  it('moves an item to the target index', () => {
    expect(moveItemAt(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  });

  it('returns null for a no-op or out-of-range move', () => {
    expect(moveItemAt(['a', 'b'], 0, 0)).toBeNull();
    expect(moveItemAt(['a', 'b'], 5, 0)).toBeNull();
  });
});

describe('patchItemAt', () => {
  it('merges the patch into the indexed item without mutating', () => {
    const list = [
      { name: 'a', count: 1 },
      { name: 'b', count: 2 },
    ];

    const next = patchItemAt(list, 1, { count: 9 });

    expect(next).toEqual([
      { name: 'a', count: 1 },
      { name: 'b', count: 9 },
    ]);
    expect(list[1]).toEqual({ name: 'b', count: 2 });
  });
});

describe('setItemAt', () => {
  it('replaces the item at the index', () => {
    expect(setItemAt(['a', 'b', 'c'], 1, 'z')).toEqual(['a', 'z', 'c']);
  });
});

describe('removeItemAt', () => {
  it('drops the item at the index', () => {
    expect(removeItemAt(['a', 'b', 'c'], 1)).toEqual(['a', 'c']);
  });
});

describe('emptyToNull', () => {
  it('maps empty string to null and keeps other values', () => {
    expect(emptyToNull('')).toBeNull();
    expect(emptyToNull('x')).toBe('x');
  });
});

describe('useListKeys', () => {
  it('mints stable unique keys and resizes with the list', () => {
    const { result, rerender } = renderHook(
      ({ length }: { length: number }) => useListKeys(length),
      { initialProps: { length: 2 } },
    );

    expect(result.current).toHaveLength(2);
    expect(new Set(result.current).size).toBe(2);
    const first = result.current[0];

    rerender({ length: 3 });

    expect(result.current).toHaveLength(3);
    expect(result.current[0]).toBe(first);

    rerender({ length: 1 });

    expect(result.current).toHaveLength(1);
  });
});
