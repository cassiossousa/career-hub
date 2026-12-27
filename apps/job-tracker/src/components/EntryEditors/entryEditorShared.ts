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
