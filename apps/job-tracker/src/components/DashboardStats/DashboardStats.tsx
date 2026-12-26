import AllInboxOutlinedIcon from '@mui/icons-material/AllInboxOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DateRangeOutlinedIcon from '@mui/icons-material/DateRangeOutlined';
import TodayOutlinedIcon from '@mui/icons-material/TodayOutlined';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import { Box, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useJobStats } from '../../services/api/jobs';
import {
  APPLICATION_STATUS_ORDER,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';
import type { JobStats } from '../../services/types/job';
import { LoadingState } from '../AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../AsyncStatus/QueryStatus';

const EMPTY_VALUE = '-';

const statOrDash = (value: number | undefined): ReactNode =>
  value ?? EMPTY_VALUE;

function activeApplications(stats: JobStats | undefined): number | undefined {
  if (stats === undefined) return undefined;
  return APPLICATION_STATUS_ORDER.reduce(
    (sum, status) =>
      TERMINAL_APPLICATION_STATUSES.has(status)
        ? sum
        : sum + (stats.applicationsByStatus[status] ?? 0),
    0,
  );
}

function StatCard({
  value,
  label,
  icon: Icon,
}: {
  value: ReactNode;
  label: string;
  icon: typeof WorkOutlineOutlinedIcon;
}) {
  return (
    <Grid size={{ xs: 12, sm: 6, md: 'grow' }}>
      <Card variant="outlined" sx={{ height: '100%' }}>
        <CardContent>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                display: 'flex',
                color: 'primary.main',
                '& svg': { fontSize: 28 },
              }}
            >
              <Icon />
            </Box>
            <Box>
              <Typography component="div" variant="h5">
                {value}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {label}
              </Typography>
            </Box>
          </Stack>
        </CardContent>
      </Card>
    </Grid>
  );
}

function StatsGrid({ stats }: { stats: JobStats | undefined }) {
  const { messages } = useTranslation();
  const d = messages.dashboard;
  return (
    <Grid container spacing={2}>
      <StatCard
        value={statOrDash(stats?.total)}
        label={d.totalJobs}
        icon={WorkOutlineOutlinedIcon}
      />
      <StatCard
        value={statOrDash(stats?.jobsByAge['<1d'])}
        label={d.jobsToday}
        icon={TodayOutlinedIcon}
      />
      <StatCard
        value={statOrDash(stats?.jobsByAge['1-7d'])}
        label={d.jobsThisWeek}
        icon={DateRangeOutlinedIcon}
      />
      <StatCard
        value={statOrDash(stats?.jobsByAge['7-30d'])}
        label={d.jobsThisMonth}
        icon={CalendarMonthOutlinedIcon}
      />
      <StatCard
        value={statOrDash(activeApplications(stats))}
        label={d.activeApplications}
        icon={AllInboxOutlinedIcon}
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
