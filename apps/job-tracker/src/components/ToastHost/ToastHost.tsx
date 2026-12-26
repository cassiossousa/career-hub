import { ToastStack } from '@career-hub/ui/components';
import { useTranslation } from '../../i18n/Provider';
import { useToastStore } from '../../store/toastStore';

export function ToastHost() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);
  const { messages } = useTranslation();

  return (
    <ToastStack
      toasts={toasts}
      onDismiss={dismiss}
      closeLabel={messages.common.close}
    />
  );
}
