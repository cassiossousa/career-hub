import { MenuItem, type SxProps, type Theme } from '@mui/material';
import { useId } from 'react';
import { useTranslation } from '../../i18n/Provider';
import {
  APPLICATION_STATUS_ORDER,
  type ApplicationStatus,
} from '../../services/types/application';
import { EnumSelectField } from '../EnumSelectField/EnumSelectField';

interface ApplicationStatusSelectProps {
  value: ApplicationStatus;
  onChange: (status: ApplicationStatus) => void;
  disabled?: boolean | undefined;
  sx?: SxProps<Theme> | undefined;
  'data-agent-id'?: string | undefined;
}

// Returns the MenuItem elements (not a component) - MUI Select inspects its
// children directly, so items wrapped in a component would not register.
export function useApplicationStatusMenuItems() {
  const { messages } = useTranslation();
  return APPLICATION_STATUS_ORDER.map((status) => (
    <MenuItem key={status} value={status}>
      {messages.applications.status[status]}
    </MenuItem>
  ));
}

export function ApplicationStatusSelect({
  value,
  onChange,
  disabled,
  sx,
  'data-agent-id': agentId,
}: ApplicationStatusSelectProps) {
  const { messages } = useTranslation();
  const labelId = useId();
  return (
    <EnumSelectField<ApplicationStatus>
      label={messages.applications.statusLabel}
      labelId={labelId}
      value={value}
      options={APPLICATION_STATUS_ORDER}
      optionLabel={(status) => messages.applications.status[status]}
      onChange={onChange}
      disabled={disabled}
      sx={sx ?? { minWidth: 140 }}
      data-agent-id={agentId}
    />
  );
}
