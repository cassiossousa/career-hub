import {
  Alert,
  Button,
  Stack,
  type SxProps,
  TextField,
  type TextFieldProps,
  type Theme,
} from '@mui/material';
import { type ReactNode, useState } from 'react';
import {
  QueryErrorAlert,
  QueryGate,
  type QueryLike,
} from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';

interface PanelGateProps<T> {
  query: QueryLike<T>;
  subject?: string | undefined;
  children: (data: T) => ReactNode;
}

/** Loading/error gate for hub panels; `data` may legitimately be `null`. */
export function PanelGate<T>({ query, subject, children }: PanelGateProps<T>) {
  return (
    <QueryGate query={query} subject={subject} empty={null}>
      {children}
    </QueryGate>
  );
}

interface QueryErrorLike {
  error: unknown;
  refetch: () => unknown;
}

/** Error alert that retries the failed query - shared by hub panels and editors. */
export function QueryErrorState({
  query,
  subject,
}: {
  query: QueryErrorLike;
  subject?: string | undefined;
}) {
  return (
    <QueryErrorAlert
      error={query.error}
      subject={subject}
      onRetry={() => {
        void query.refetch();
      }}
    />
  );
}

/** Responsive row wrapper for form fields. */
export function FieldRow({ children }: { children: ReactNode }) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5 }}>
      {children}
    </Stack>
  );
}

interface AgentIdProp {
  'data-agent-id'?: string | undefined;
}

interface HubTextFieldProps extends AgentIdProp {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string | undefined;
  error?: boolean | undefined;
  helperText?: string | undefined;
  fullWidth?: boolean | undefined;
  multiline?: boolean | undefined;
  minRows?: number | undefined;
  maxLength?: number | undefined;
  sx?: SxProps<Theme> | undefined;
  slotProps?: Omit<NonNullable<TextFieldProps['slotProps']>, 'htmlInput'>;
}

/** Single-line text input shared by hub entity forms; `onChange` yields the raw value. */
export function HubTextField({
  label,
  value,
  onChange,
  type,
  error,
  helperText,
  fullWidth = false,
  multiline = false,
  minRows,
  maxLength,
  sx,
  slotProps,
  'data-agent-id': agentId,
}: HubTextFieldProps) {
  return (
    <TextField
      size="small"
      fullWidth={fullWidth}
      multiline={multiline}
      minRows={minRows}
      label={label}
      value={value}
      type={type}
      error={error}
      helperText={helperText}
      sx={sx}
      slotProps={{ ...slotProps, htmlInput: { maxLength } }}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      data-agent-id={agentId}
    />
  );
}

/** Draft object + patch updater shared by hub entity forms. `field(key)` returns a typed single-field setter for `onChange` props. */
export function useDraftFields<T extends object>(initial: T) {
  const [draft, setDraft] = useState<T>(initial);
  const update = (patch: Partial<T>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  const field =
    <K extends keyof T>(key: K) =>
    (value: T[K]) => {
      setDraft((current) => Object.assign({}, current, { [key]: value }));
    };
  return { draft, update, field };
}

interface FormActionsProps extends AgentIdProp {
  submitLabel: string;
  pending: boolean;
  disabled?: boolean | undefined;
  onSubmit: () => void;
  onCancel: () => void;
  error?: boolean | undefined;
}

export function FormActions({
  submitLabel,
  pending,
  disabled = false,
  onSubmit,
  onCancel,
  error = false,
  'data-agent-id': agentId,
}: FormActionsProps) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={1} data-agent-id={agentId}>
      <Stack direction="row" sx={{ gap: 1 }}>
        <Button
          variant="contained"
          size="small"
          disabled={disabled || pending}
          onClick={onSubmit}
          data-agent-id="button-submit-label"
        >
          {submitLabel}
        </Button>
        <Button size="small" onClick={onCancel} data-agent-id="button-cancel">
          {messages.common.cancel}
        </Button>
      </Stack>
      {error && <Alert severity="error">{messages.common.error}</Alert>}
    </Stack>
  );
}

interface MutationFormActionsProps extends AgentIdProp {
  mutation: { isPending: boolean; isError: boolean };
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  disabled?: boolean | undefined;
}

/** `FormActions` pre-wired to a react-query mutation's pending/error state. */
export function MutationFormActions({
  mutation,
  submitLabel,
  onSubmit,
  onCancel,
  disabled,
  'data-agent-id': agentId,
}: MutationFormActionsProps) {
  return (
    <FormActions
      submitLabel={submitLabel}
      pending={mutation.isPending}
      disabled={disabled}
      onSubmit={onSubmit}
      onCancel={onCancel}
      error={mutation.isError}
      data-agent-id={agentId}
    />
  );
}
