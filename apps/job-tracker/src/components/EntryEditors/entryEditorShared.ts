import type { SxProps, Theme } from '@mui/material';
import { useMemo, useState } from 'react';
import { useSkills } from '../../services/api/skills';

export type ListScalar = string | number | null | undefined;
export type EntryUpdater<T> = (
  key: keyof T & string,
  value: T[keyof T] | ListScalar,
) => void;

export const fieldFlex: SxProps<Theme> = { flex: 1, minWidth: 160 };
export const fieldFlexWide: SxProps<Theme> = { flex: 1, minWidth: 180 };
export const fieldFlexTitle: SxProps<Theme> = { flex: 1, minWidth: 200 };
export const fieldFixed: SxProps<Theme> = { minWidth: 140 };
export const fieldNarrow: SxProps<Theme> = { minWidth: 120 };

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

export function textToStringList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export const emptyToNull = (value: string) => (value === '' ? null : value);

export function useSkillCatalog() {
  const skillsQuery = useSkills();
  const skillNames = useMemo<readonly string[]>(
    () => skillsQuery.data?.skills.map((skill) => skill.name) ?? [],
    [skillsQuery.data],
  );
  return { skillNames, catalogReady: skillsQuery.data !== undefined };
}
