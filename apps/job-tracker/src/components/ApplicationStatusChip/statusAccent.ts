import type { ApplicationStatus } from '../../services/types/application';

export const APPLICATION_STATUS_ACCENT_COLORS: Record<
  ApplicationStatus,
  string
> = {
  saved: 'divider',
  applied: 'info.main',
  screening: 'primary.main',
  interview: 'warning.main',
  offer: 'success.main',
  rejected: 'error.main',
  withdrawn: 'divider',
  no_response: 'divider',
};
