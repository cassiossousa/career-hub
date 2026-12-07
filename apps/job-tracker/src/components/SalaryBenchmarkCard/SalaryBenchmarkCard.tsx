import { Card, CardContent } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import {
  useSalaryBenchmarkApplication,
  useSalaryBenchmarkJob,
} from '../../services/api/salaryBenchmark';
import { LoadingState } from '../AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../AsyncStatus/QueryStatus';
import { SalaryBenchmarkBody } from './SalaryBenchmarkBody';

interface SalaryBenchmarkCardProps {
  jobId: number;
  applicationId?: number | undefined;
}

export function SalaryBenchmarkCard({
  jobId,
  applicationId,
}: SalaryBenchmarkCardProps) {
  const { messages } = useTranslation();
  const jobQuery = useSalaryBenchmarkJob(
    jobId,
    {},
    {
      enabled: applicationId === undefined,
    },
  );
  const appQuery = useSalaryBenchmarkApplication(
    applicationId ?? 0,
    {},
    {
      enabled: applicationId !== undefined,
    },
  );
  const query = applicationId === undefined ? jobQuery : appQuery;

  return (
    <Card>
      <CardContent>
        {query.isLoading && <LoadingState />}
        {query.isError && (
          <QueryErrorAlert
            error={query.error}
            subject={messages.salaryBenchmark.title}
            onRetry={() => {
              void query.refetch();
            }}
          />
        )}
        {query.data !== undefined && (
          <SalaryBenchmarkBody benchmark={query.data} />
        )}
      </CardContent>
    </Card>
  );
}
