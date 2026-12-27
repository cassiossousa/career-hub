import { StatusChip } from '@career-hub/ui/components';
import { Stack, Typography } from '@mui/material';
import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplicationStatusChip } from '../../components/ApplicationStatusChip/ApplicationStatusChip';
import { ApplyRunStatusChip } from '../../components/ApplyRunStatusChip/ApplyRunStatusChip';
import { JobDetailLink } from '../../components/EntityLinks/EntityLinks';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { useLatestApplyRun } from '../../services/api/applyRuns';
import { type JobSummary, useJobSummariesFor } from '../../services/api/jobs';
import type { Application } from '../../services/types/application';
import type { ApplyRun } from '../../services/types/applyRun';
import { OverviewEditor } from './HubOverviewEditor';

function LatestRunRow({ latestRun }: { latestRun: ApplyRun }) {
  const { messages } = useTranslation();
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Typography variant="body2" color="text.secondary">
        {messages.apply.review.latestRun}:
      </Typography>
      <ApplyRunStatusChip status={latestRun.status} />
      <RouterLink to={routePaths.applyRun(String(latestRun.id))}>
        {messages.apply.review.viewRun}
      </RouterLink>
    </Stack>
  );
}

function OverviewHeader({
  application,
  title,
  company,
  latestRun,
}: {
  application: Application;
  title: string;
  company: string | null;
  latestRun: ApplyRun | undefined;
}) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={1}>
      <Typography component="h2" variant="h6">
        <JobDetailLink jobId={application.jobId}>{title}</JobDetailLink>
      </Typography>
      {company !== null && (
        <Typography variant="body2" color="text.secondary">
          {messages.applicationHub.overview.company}: {company}
        </Typography>
      )}
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        <ApplicationStatusChip status={application.status} />
        {application.tags.map((tag) => (
          <StatusChip key={tag} label={tag} variant="outlined" />
        ))}
      </Stack>
      {latestRun !== undefined && <LatestRunRow latestRun={latestRun} />}
    </Stack>
  );
}

function overviewJobInfo(
  summary: JobSummary | null,
  fallbackTitle: string,
): { title: string; company: string | null } {
  return {
    title: summary?.title ?? fallbackTitle,
    company: summary?.company ?? null,
  };
}

export function HubOverview({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const jobIds = useMemo(() => [application.jobId], [application.jobId]);
  const jobSummaries = useJobSummariesFor(jobIds);
  const latestRunQuery = useLatestApplyRun(application.id);
  const latestRun = latestRunQuery.data?.runs[0];

  const summary = jobSummaries.get(application.jobId) ?? null;
  const fallbackTitle = interpolate(messages.applications.jobFallback, {
    id: String(application.jobId),
  });
  const { title, company } = overviewJobInfo(summary, fallbackTitle);

  return (
    <Stack spacing={3}>
      <OverviewHeader
        application={application}
        title={title}
        company={company}
        latestRun={latestRun}
      />
      <OverviewEditor application={application} title={title} />
    </Stack>
  );
}
