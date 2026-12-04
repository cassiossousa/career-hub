import { FormControl, InputLabel, MenuItem, Select } from '@mui/material';
import { useId } from 'react';

export const ageOptions = [
  { value: 1, key: 'oneDay' },
  { value: 7, key: 'sevenDays' },
  { value: 30, key: 'thirtyDays' },
  { value: 90, key: 'ninetyDays' },
] as const;

interface EnumSelectProps<T extends string> {
  label: string;
  allLabel: string;
  value: T | '';
  onChange: (value: T | undefined) => void;
  options: readonly T[];
  renderOption: (option: T) => string;
  'data-agent-id'?: string | undefined;
}

export function EnumSelect<T extends string>({
  label,
  allLabel,
  value,
  onChange,
  options,
  renderOption,
  'data-agent-id': agentId,
}: EnumSelectProps<T>) {
  const labelId = useId();

  return (
    <FormControl size="small" sx={{ minWidth: 150 }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        value={value}
        label={label}
        onChange={(e) => {
          onChange(e.target.value === '' ? undefined : (e.target.value as T));
        }}
        data-agent-id={agentId}
      >
        <MenuItem value="">{allLabel}</MenuItem>
        {options.map((option) => (
          <MenuItem key={option} value={option}>
            {renderOption(option)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

interface NullableNumberSelectProps {
  label: string;
  allLabel: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  options: readonly { value: number; label: string }[];
  minWidth: number;
  'data-agent-id'?: string | undefined;
}

export function NullableNumberSelect({
  label,
  allLabel,
  value,
  onChange,
  options,
  minWidth,
  'data-agent-id': agentId,
}: NullableNumberSelectProps) {
  const labelId = useId();
  const handleChange = (e: { target: { value: unknown } }) => {
    onChange(e.target.value === '' ? undefined : Number(e.target.value));
  };

  return (
    <FormControl size="small" sx={{ minWidth }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select<string | number>
        labelId={labelId}
        value={value ?? ''}
        label={label}
        onChange={handleChange}
        data-agent-id={agentId}
      >
        <MenuItem value="">{allLabel}</MenuItem>
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
