import { FormControl, InputLabel, Select } from '@mui/material';
import { type ReactNode, useId } from 'react';

interface FilterSelectProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  children: ReactNode;
  'data-agent-id'?: string | undefined;
}

// Children must be MenuItem elements, not a component - MUI Select inspects
// its children directly.
export function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  children,
  'data-agent-id': agentId,
}: FilterSelectProps<T>) {
  const labelId = useId();
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        label={label}
        value={value}
        onChange={(e) => {
          onChange(e.target.value as T);
        }}
        data-agent-id={agentId}
      >
        {children}
      </Select>
    </FormControl>
  );
}
