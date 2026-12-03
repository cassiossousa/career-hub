import {
  Button,
  Card,
  CardContent,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import {
  LoadingState,
  QueryErrorAlert,
} from '../../components/AsyncStatus/AsyncStatus';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { useApplications } from '../../services/api/applications';
import { type JobSummary, useJobSummaries } from '../../services/api/jobs';
import type { Application } from '../../services/types/application';
import type { Translation } from '../../types/i18n';

const MAX_ITEMS = 5;

type JobSummaries = ReturnType<typeof useJobSummaries>;

function FollowUpItem({
  application,
  summary,
  locale,
  jobFallback,
}: {
  application: Application;
  summary: JobSummary | undefined;
  locale: string;
  jobFallback: string;
}) {
  const title =
    summary?.title ??
    interpolate(jobFallback, { id: String(application.jobId) });
  return (
    <Stack
      component="li"
      direction="row"
      sx={{ gap: 1, alignItems: 'baseline', flexWrap: 'wrap' }}
    >
      <Link
        component={RouterLink}
        to={routePaths.applicationDetail(String(application.id))}
        variant="body2"
      >
        {title}
      </Link>
      {summary !== undefined && (
        <Typography variant="body2" color="text.secondary">
          {summary.company}
        </Typography>
      )}
      {application.followUpAt !== null && (
        <Typography variant="caption" color="text.secondary">
          {new Date(application.followUpAt).toLocaleDateString(locale)}
        </Typography>
      )}
    </Stack>
  );
}

function FollowUpsList({
  applications,
  jobSummaries,
  locale,
  jobFallback,
}: {
  applications: Application[];
  jobSummaries: JobSummaries;
  locale: string;
  jobFallback: string;
}) {
  const visible = applications.slice(0, MAX_ITEMS);
  return (
    <Stack spacing={1} component="ul" sx={{ m: 0, pl: 0, listStyle: 'none' }}>
      {visible.map((application) => (
        <FollowUpItem
          key={application.id}
          application={application}
          summary={jobSummaries.get(application.jobId)}
          locale={locale}
          jobFallback={jobFallback}
        />
      ))}
    </Stack>
  );
}

function FollowUpsHeader({ title, total }: { title: string; total: number }) {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', justifyContent: 'space-between' }}
    >
      <Typography component="h2" variant="h6">
        {title}
      </Typography>
      {total > 0 && (
        <Typography variant="body2" color="text.secondary">
          {total}
        </Typography>
      )}
    </Stack>
  );
}

interface FollowUpsContentProps {
  applications: Application[];
  total: number;
  jobSummaries: JobSummaries;
  locale: string;
  messages: Translation;
}

function FollowUpsContent({
  applications,
  total,
  jobSummaries,
  locale,
  messages,
}: FollowUpsContentProps) {
  const t = messages.dashboard.followUps;
  return (
    <Card>
      <CardContent>
        <Stack spacing={1.5}>
          <FollowUpsHeader title={t.title} total={total} />
          {applications.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              {t.empty}
            </Typography>
          ) : (
            <FollowUpsList
              applications={applications}
              jobSummaries={jobSummaries}
              locale={locale}
              jobFallback={messages.applications.jobFallback}
            />
          )}
          <Button
            component={RouterLink}
            to={routePaths.applications}
            size="small"
            sx={{ alignSelf: 'flex-start' }}
          >
            {t.viewAll}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

function FollowUpsQuery({
  children,
}: {
  children: (data: {
    applications: Application[];
    total: number;
  }) => React.ReactNode;
}) {
  const { messages } = useTranslation();
  const query = useApplications({ followUp: 'due' });
  if (query.isLoading) {
    return <LoadingState label={messages.common.loading} />;
  }
  if (query.isError) {
    return (
      <QueryErrorAlert
        error={query.error}
        subject={messages.dashboard.followUps.title}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }
  const page = query.data;
  if (page === undefined) {
    return <LoadingState label={messages.common.loading} />;
  }
  return (
    <>{children({ applications: page.applications, total: page.total })}</>
  );
}

export function FollowUpsCard() {
  const { locale, messages } = useTranslation();
  const jobSummaries = useJobSummaries();

  return (
    <FollowUpsQuery>
      {({ applications, total }) => (
        <FollowUpsContent
          applications={applications}
          total={total}
          jobSummaries={jobSummaries}
          locale={locale}
          messages={messages}
        />
      )}
    </FollowUpsQuery>
  );
}
