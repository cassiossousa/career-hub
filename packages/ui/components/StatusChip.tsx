import type { ChipProps } from '@mui/material';
import { Chip } from '@mui/material';
import type { ReactNode } from 'react';

export type StatusChipColor = NonNullable<ChipProps['color']>;

export interface StatusChipProps {
  label: ReactNode;
  color?: StatusChipColor;
  variant?: 'filled' | 'outlined';
  sx?: ChipProps['sx'];
}

/** Small status badge; the canonical non-interactive chip across apps. */
export function StatusChip({
  label,
  color = 'default',
  variant = 'filled',
  sx,
}: StatusChipProps) {
  return (
    <Chip label={label} color={color} size="small" variant={variant} sx={sx} />
  );
}
