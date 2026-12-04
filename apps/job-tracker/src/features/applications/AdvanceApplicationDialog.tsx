import { TextField } from '@mui/material';
import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import {
  type ApplicationStatus,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';

interface ReasonFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  'data-agent-id'?: string | undefined;
}

function ReasonField({
  label,
  value,
  onChange,
  'data-agent-id': agentId,
}: ReasonFieldProps) {
  return (
    <TextField
      fullWidth
      size="small"
      label={label}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      sx={{ mt: 2 }}
      slotProps={{ htmlInput: { maxLength: 500 } }}
      data-agent-id={agentId ?? 'text-field'}
    />
  );
}

interface AdvanceApplicationDialogProps {
  open: boolean;
  title: string;
  target: ApplicationStatus;
  onConfirm: (reason: string | undefined) => void;
  onCancel: () => void;
}

export function AdvanceApplicationDialog({
  open,
  title,
  target,
  onConfirm,
  onCancel,
}: AdvanceApplicationDialogProps) {
  const { messages } = useTranslation();
  const [reason, setReason] = useState('');
  const needsReason = TERMINAL_APPLICATION_STATUSES.has(target);
  const statusLabel = messages.applications.status[target];

  return (
    <ConfirmDialog
      open={open}
      title={messages.applications.advanceConfirmTitle}
      body={interpolate(messages.applications.advanceConfirmBody, {
        title,
        status: statusLabel,
      })}
      confirmLabel={messages.common.next}
      cancelLabel={messages.common.cancel}
      danger={needsReason}
      onConfirm={() => {
        onConfirm(reason.trim() === '' ? undefined : reason.trim());
        setReason('');
      }}
      onCancel={() => {
        setReason('');
        onCancel();
      }}
    >
      {needsReason && (
        <ReasonField
          label={messages.applications.reasonLabel}
          value={reason}
          onChange={setReason}
          data-agent-id="reason-field-reason-label"
        />
      )}
    </ConfirmDialog>
  );
}
