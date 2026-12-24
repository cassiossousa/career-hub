import { Stack } from '@mui/material';
import { ApplicationPipeline } from '../../components/ApplicationPipeline/ApplicationPipeline';
import { DashboardStats } from '../../components/DashboardStats/DashboardStats';
import { FilterBar } from '../../components/FilterBar/FilterBar';
import { PageHeader } from '../../components/PageHeader/PageHeader';
import { Recommendations } from '../../components/Recommendations/Recommendations';
import { useTranslation } from '../../i18n/Provider';
import { FollowUpsCard } from './FollowUpsCard';

export function Dashboard() {
  const { messages } = useTranslation();

  return (
    <Stack spacing={3}>
      <PageHeader title={messages.dashboard.title} />
      <DashboardStats />
      <FollowUpsCard />
      <FilterBar />
      <Recommendations />
      <ApplicationPipeline />
    </Stack>
  );
}
