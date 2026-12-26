import { Alert, Box, Button } from '@mui/material';
import { useEffect } from 'react';

export type ToastStackSeverity = 'success' | 'error' | 'warning' | 'info';

export interface ToastStackAction {
  label: string;
  onClick: () => void;
}

export interface ToastStackItem {
  id: number;
  severity: ToastStackSeverity;
  message: string;
  action?: ToastStackAction | undefined;
  /** Auto-dismiss delay; 0/undefined keeps the toast until dismissed. */
  durationMs?: number | undefined;
}

export interface ToastStackProps {
  toasts: readonly ToastStackItem[];
  onDismiss: (id: number) => void;
  closeLabel: string;
}

interface ToastActionButtonProps {
  action: ToastStackAction;
  id: number;
  onDismiss: (id: number) => void;
}

function ToastActionButton({ action, id, onDismiss }: ToastActionButtonProps) {
  return (
    <Button
      color="inherit"
      size="small"
      data-agent-id="button-toast-action"
      onClick={() => {
        action.onClick();
        onDismiss(id);
      }}
    >
      {action.label}
    </Button>
  );
}

function ToastItem({
  toast,
  onDismiss,
  closeLabel,
}: {
  toast: ToastStackItem;
  onDismiss: (id: number) => void;
  closeLabel: string;
}) {
  useEffect(() => {
    const durationMs = toast.durationMs ?? 0;
    if (durationMs <= 0) return;
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, durationMs);
    return () => {
      clearTimeout(timer);
    };
  }, [toast.id, toast.durationMs, onDismiss]);

  return (
    <Alert
      severity={toast.severity}
      closeText={closeLabel}
      onClose={() => {
        onDismiss(toast.id);
      }}
      action={
        toast.action === undefined ? undefined : (
          <ToastActionButton
            action={toast.action}
            id={toast.id}
            onDismiss={onDismiss}
          />
        )
      }
    >
      {toast.message}
    </Alert>
  );
}

/** Fixed bottom-right stack of transient alerts; store- and i18n-agnostic. */
export function ToastStack({ toasts, onDismiss, closeLabel }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <Box
      sx={{
        position: 'fixed',
        bottom: 16,
        right: 16,
        zIndex: (theme) => theme.zIndex.snackbar,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        maxWidth: 420,
        width: '100%',
      }}
    >
      {toasts.map((toast) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          onDismiss={onDismiss}
          closeLabel={closeLabel}
        />
      ))}
    </Box>
  );
}
