import { Alert, Box, Button } from '@mui/material';
import { useEffect } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { type Toast, useToastStore } from '../../store/toastStore';

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((state) => state.dismiss);
  const { messages } = useTranslation();

  useEffect(() => {
    if (toast.durationMs <= 0) return;
    const timer = setTimeout(() => {
      dismiss(toast.id);
    }, toast.durationMs);
    return () => {
      clearTimeout(timer);
    };
  }, [toast.id, toast.durationMs, dismiss]);

  return (
    <Alert
      severity={toast.severity}
      closeText={messages.common.close}
      onClose={() => {
        dismiss(toast.id);
      }}
      action={
        toast.action === undefined ? undefined : (
          <Button
            color="inherit"
            size="small"
            data-agent-id="button-toast-action"
            onClick={() => {
              toast.action?.onClick();
              dismiss(toast.id);
            }}
          >
            {toast.action.label}
          </Button>
        )
      }
    >
      {toast.message}
    </Alert>
  );
}

export function ToastHost() {
  const toasts = useToastStore((state) => state.toasts);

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
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </Box>
  );
}
