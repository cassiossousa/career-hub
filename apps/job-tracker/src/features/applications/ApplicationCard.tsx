import { resolvePlural } from '@career-hub/i18n';
import { Card, CardContent, Checkbox, Stack, Typography } from '@mui/material';
import { ApplicationStatusChip } from '../../components/ApplicationStatusChip/ApplicationStatusChip';
import { FollowUpText } from '../../components/FollowUpText/FollowUpText';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import {
  daysInCurrentStatus,
  isQuietApplication,
} from '../../services/applicationStaleness';
import {
  type Application,
  type ApplicationStatus,
  NEXT_APPLICATION_STATUS,
} from '../../services/types/application';
import { ApplicationCardActions } from './ApplicationCardActions';

const STATUS_ACCENT_COLOR: Record<ApplicationStatus, string> = {
  saved: 'divider',
  applied: 'info.main',
  screening: 'primary.main',
  interview: 'warning.main',
  offer: 'success.main',
  rejected: 'error.main',
  withdrawn: 'divider',
  no_response: 'divider',
};

import { ApplicationNotes } from './ApplicationCardNotes';
import { JobDetailLink } from './EntityLinks';

function QuietDaysCaption({ days }: { days: number | null }) {
  const { messages, locale } = useTranslation();
  if (days === null) {
    return null;
  }
  return (
    <Typography variant="caption" color="warning.main">
      {interpolate(
        resolvePlural(messages.applications.quietDays, days, locale),
        {
          days: String(days),
        },
      )}
    </Typography>
  );
}

function ApplicationMetaChips({
  application,
  quietDays,
}: {
  application: Application;
  quietDays: number | null;
}) {
  const { messages, locale } = useTranslation();
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      <ApplicationStatusChip status={application.status} />
      {application.appliedAt && (
        <Typography variant="caption" color="text.secondary">
          {messages.applications.appliedAt}:{' '}
          {new Date(application.appliedAt).toLocaleDateString(locale)}
        </Typography>
      )}
      <FollowUpText
        application={application}
        variant="caption"
        respectTerminalStatuses
        includeTime={false}
      />
      <Typography variant="caption" color="text.secondary">
        {messages.applications.statusChangedAt}:{' '}
        {new Date(application.statusChangedAt).toLocaleDateString(locale)}
      </Typography>
      <QuietDaysCaption days={quietDays} />
    </Stack>
  );
}

function CardJobTitle({
  application,
  title,
  company,
}: {
  application: Application;
  title: string;
  company: string | null;
}) {
  const { messages } = useTranslation();
  return (
    <>
      <Typography component="h3" variant="h6" noWrap>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" noWrap>
        <JobDetailLink
          jobId={application.jobId}
          variant="body2"
          color="text.secondary"
        >
          {company ??
            interpolate(messages.applications.jobFallback, {
              id: String(application.jobId),
            })}
        </JobDetailLink>
      </Typography>
    </>
  );
}

function ApplicationCardHeading({
  application,
  title,
  company,
  selected,
  quietDays,
  onToggleSelect,
}: {
  application: Application;
  title: string;
  company: string | null;
  selected: boolean;
  quietDays: number | null;
  onToggleSelect: (id: number) => void;
}) {
  return (
    <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
      <Checkbox
        checked={selected}
        onChange={() => {
          onToggleSelect(application.id);
        }}
        slotProps={{
          input: { 'aria-label': `Select ${title}` },
        }}
        sx={{ p: 0, mt: -0.5 }}
        data-agent-id="checkbox"
      />
      <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
        <CardJobTitle
          application={application}
          title={title}
          company={company}
        />
        <ApplicationMetaChips application={application} quietDays={quietDays} />
      </Stack>
    </Stack>
  );
}

interface ApplicationCardProps {
  application: Application;
  title: string;
  company: string | null;
  selected: boolean;
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}

export function ApplicationCard({
  application,
  title,
  company,
  selected,
  onToggleSelect,
  onRequestAdvance,
}: ApplicationCardProps) {
  const nextStatus = NEXT_APPLICATION_STATUS[application.status];
  const quietDays = isQuietApplication(application)
    ? daysInCurrentStatus(application)
    : null;

  return (
    <Card
      variant="outlined"
      sx={{
        borderLeft: '3px solid',
        borderLeftColor: STATUS_ACCENT_COLOR[application.status],
      }}
    >
      <CardContent>
        <Stack spacing={1}>
          <ApplicationCardHeading
            application={application}
            title={title}
            company={company}
            selected={selected}
            quietDays={quietDays}
            onToggleSelect={onToggleSelect}
          />

          <ApplicationNotes application={application} />

          <ApplicationCardActions
            application={application}
            nextStatus={nextStatus}
            onRequestAdvance={onRequestAdvance}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
