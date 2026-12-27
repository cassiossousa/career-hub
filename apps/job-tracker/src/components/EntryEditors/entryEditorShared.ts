import type { SxProps, Theme } from '@mui/material';
import { useState } from 'react';

export type ListScalar = string | number | null | undefined;
export type EntryUpdater<T> = (
  key: keyof T & string,
  value: T[keyof T] | ListScalar,
) => void;

// Below sm a field claims the whole row so wrapped rows never squeeze two
// inputs side by side on phones; sm+ keeps the previous grow/fixed sizing.
const stackBelowSm = { xs: '100%', sm: '0%' } as const;
const stackBelowSmFixed = { xs: '100%', sm: 'auto' } as const;

export const fieldFlex: SxProps<Theme> = {
  flex: 1,
  minWidth: 160,
  flexBasis: stackBelowSm,
};
export const fieldFlexWide: SxProps<Theme> = {
  flex: 1,
  minWidth: 180,
  flexBasis: stackBelowSm,
};
export const fieldFixed: SxProps<Theme> = {
  minWidth: 140,
  flexBasis: stackBelowSmFixed,
};

export function useListKeys(length: number): string[] {
  const [keys, setKeys] = useState<string[]>(() =>
    Array.from({ length }, () => crypto.randomUUID()),
  );
  if (keys.length !== length) {
    const next = Array.from(
      { length },
      (_, index) => keys[index] ?? crypto.randomUUID(),
    );
    setKeys(next);
    return next;
  }
  return keys;
}

export const emptyToNull = (value: string) => (value === '' ? null : value);

/** Comma/semicolon-free delimited list parse: trim, drop empties. */
export function parseDelimitedItems(source: string): string[] {
  return source
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/** Returns the reordered list, or null when the move is a no-op. */
export function moveItemAt<T>(list: T[], from: number, to: number): T[] | null {
  const item = list[from];
  if (item === undefined || from === to) return null;
  const next = [...list];
  next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function patchItemAt<T extends object>(
  list: T[],
  index: number,
  patch: Partial<T>,
): T[] {
  return list.map((item, i) =>
    i === index ? Object.assign({}, item, patch) : item,
  );
}

export function setItemAt<T>(list: T[], index: number, value: T): T[] {
  return list.map((item, i) => (i === index ? value : item));
}

export function removeItemAt<T>(list: T[], index: number): T[] {
  return list.filter((_, i) => i !== index);
}
