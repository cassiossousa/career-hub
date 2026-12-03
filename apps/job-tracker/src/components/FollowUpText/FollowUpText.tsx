import { Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import {
  type Application,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';

const renderedAtMs = Date.now();

interface FollowUpTextProps {
  application: Application;
  variant: 'caption' | 'body2';
  respectTerminalStatuses: boolean;
  includeTime: boolean;
}

/** Follow-up due label shared by the application card and job detail views. */
export function FollowUpText({
  application,
  variant,
  respectTerminalStatuses,
  includeTime,
}: FollowUpTextProps) {
  const { messages, locale } = useTranslation();
  if (application.followUpAt == null) {
    return null;
  }
  const overdue =
    new Date(application.followUpAt).getTime() <= renderedAtMs &&
    (!respectTerminalStatuses ||
      !TERMINAL_APPLICATION_STATUSES.has(application.status));
  const formatted = includeTime
    ? new Date(application.followUpAt).toLocaleString(locale)
    : new Date(application.followUpAt).toLocaleDateString(locale);
  return (
    <Typography
      variant={variant}
      color={overdue ? 'warning.main' : 'text.secondary'}
    >
      {messages.applications.followUp}: {formatted}
    </Typography>
  );
}
