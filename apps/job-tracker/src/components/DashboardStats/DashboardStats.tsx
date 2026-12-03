import { Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useJobStats } from '../../services/api/jobs';
import type { JobStats } from '../../services/types/job';
import { LoadingState } from '../AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../AsyncStatus/QueryStatus';

const EMPTY_VALUE = '-';

const statOrDash = (value: number | undefined): ReactNode =>
  value ?? EMPTY_VALUE;

function StatCard({ value, label }: { value: ReactNode; label: string }) {
  return (
    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
      <Card>
        <CardContent>
          <Typography component="div" variant="h4">
            {value}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
        </CardContent>
      </Card>
    </Grid>
  );
}

function StatsGrid({ stats }: { stats: JobStats | undefined }) {
  const { messages } = useTranslation();
  return (
    <Grid container spacing={2}>
      <StatCard
        value={statOrDash(stats?.total)}
        label={messages.dashboard.totalJobs}
      />
      <StatCard
        value={statOrDash(stats?.jobsByAge['<1d'])}
        label={messages.dashboard.jobsToday}
      />
      <StatCard
        value={statOrDash(stats?.jobsByAge['1-7d'])}
        label={messages.dashboard.jobsThisWeek}
      />
      <StatCard
        value={statOrDash(stats?.jobsByAge['7-30d'])}
        label={messages.dashboard.jobsThisMonth}
      />
    </Grid>
  );
}

export function DashboardStats() {
  const { messages } = useTranslation();
  const statsQuery = useJobStats();

  return (
    <Stack spacing={2}>
      {statsQuery.isLoading && <LoadingState label={messages.common.loading} />}
      {statsQuery.isError && (
        <QueryErrorAlert
          error={statsQuery.error}
          subject={messages.dashboard.title}
          onRetry={() => void statsQuery.refetch()}
        />
      )}
      <StatsGrid stats={statsQuery.data} />
    </Stack>
  );
}
