import type { SxProps, Theme } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { LOCALES, type Locale } from '../../types/locale';
import { EnumSelectField } from '../EnumSelectField/EnumSelectField';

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
    <EnumSelectField<Locale>
      label={label}
      labelId={labelId}
      value={value}
      options={LOCALES}
      optionLabel={(locale) => messages.common.locales[locale]}
      onChange={onChange}
      disabled={disabled}
      sx={sx ?? { minWidth: 140 }}
      data-agent-id={agentId}
    />
  );
}
