import { Alert, Button, Stack } from '@mui/material';
import type { ReactNode } from 'react';
import {
  QueryErrorAlert,
  QueryGate,
} from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';

interface QueryLike<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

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

interface FormActionsProps {
  submitLabel: string;
  pending: boolean;
  disabled?: boolean | undefined;
  onSubmit: () => void;
  onCancel: () => void;
  error?: boolean | undefined;
  'data-agent-id'?: string | undefined;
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

interface MutationFormActionsProps {
  mutation: { isPending: boolean; isError: boolean };
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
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
      data-agent-id={agentId ?? 'form-actions'}
    />
  );
}
