import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  type SxProps,
  type Theme,
} from '@mui/material';

interface EnumSelectFieldProps<T extends string> {
  label: string;
  value: T;
  options: readonly T[];
  optionLabel: (option: T) => string;
  onChange: (value: T) => void;
  disabled?: boolean | undefined;
  fullWidth?: boolean | undefined;
  sx?: SxProps<Theme> | undefined;
  'data-agent-id'?: string | undefined;
}

/** Small labelled select over a fixed string enum. */
export function EnumSelectField<T extends string>({
  label,
  value,
  options,
  optionLabel,
  onChange,
  disabled,
  fullWidth,
  sx,
  'data-agent-id': agentId,
}: EnumSelectFieldProps<T>) {
  return (
    <FormControl size="small" fullWidth={fullWidth} sx={sx ?? { flex: 1 }}>
      <InputLabel>{label}</InputLabel>
      <Select
        label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = options.find((option) => option === event.target.value);
          if (next !== undefined) onChange(next);
        }}
        data-agent-id={agentId ?? 'select'}
      >
        {options.map((option) => (
          <MenuItem key={option} value={option}>
            {optionLabel(option)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
