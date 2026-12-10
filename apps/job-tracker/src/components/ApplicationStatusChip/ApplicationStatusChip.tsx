import { StatusChip, type StatusChipColor } from '@career-hub/ui/components';
import { useTranslation } from '../../i18n/Provider';
import type { ApplicationStatus } from '../../services/types/application';

const APPLICATION_STATUS_COLORS: Record<ApplicationStatus, StatusChipColor> = {
  saved: 'default',
  applied: 'info',
  screening: 'primary',
  interview: 'warning',
  offer: 'success',
  rejected: 'error',
  withdrawn: 'default',
  no_response: 'default',
};

export function ApplicationStatusChip({
  status,
}: {
  status: ApplicationStatus;
}) {
  const { messages } = useTranslation();
  return (
    <StatusChip
      label={messages.applications.status[status]}
      color={APPLICATION_STATUS_COLORS[status]}
    />
  );
}
