import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  type SxProps,
  type Theme,
} from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { LOCALES, type Locale } from '../../types/locale';

interface LocaleSelectProps {
  value: string;
  onChange: (locale: Locale) => void;
  label: string;
  disabled?: boolean | undefined;
  labelId?: string | undefined;
  sx?: SxProps<Theme> | undefined;
  'data-agent-id'?: string | undefined;
}

/** Locale picker over the supported document locales. */
export function LocaleSelect({
  value,
  onChange,
  label,
  disabled,
  labelId,
  sx,
  'data-agent-id': agentId,
}: LocaleSelectProps) {
  const { messages } = useTranslation();
  return (
    <FormControl size="small" sx={sx ?? { minWidth: 140 }}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = LOCALES.find((l) => l === event.target.value);
          if (next !== undefined) onChange(next);
        }}
        data-agent-id={agentId ?? 'select'}
      >
        {LOCALES.map((l) => (
          <MenuItem key={l} value={l}>
            {messages.common.locales[l]}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
