import { errorMessage } from '@career-hub/ui/components';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { LoadingState } from '../../components/AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';
import {
  useIngestionRuns,
  useTriggerIngestionRuns,
} from '../../services/api/ingestion';
import type { JobSource } from '../../services/types/job';
import { RunsTable, SourceCounts } from './IngestionSections';

function DashboardHeader({
  title,
  buttonLabel,
  pending,
  onRun,
}: {
  title: string;
  buttonLabel: string;
  pending: boolean;
  onRun: () => void;
}) {
  return (
    <Stack
      direction="row"
      sx={{
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        rowGap: 1,
      }}
    >
      <Stack spacing={0.5} sx={{ maxWidth: 640 }}>
        <Typography component="h1" variant="h5">
          {title}
        </Typography>
      </Stack>
      <Button
        variant="contained"
        disabled={pending}
        onClick={onRun}
        data-agent-id="button-button-label"
      >
        {buttonLabel}
      </Button>
    </Stack>
  );
}

type RunsQuery = ReturnType<typeof useIngestionRuns>;

function RunsPanel({
  query,
  sourceFilter,
  onClearSourceFilter,
  loadingLabel,
  runsTitle,
}: {
  query: RunsQuery;
  sourceFilter: JobSource | null;
  onClearSourceFilter: () => void;
  loadingLabel: string;
  runsTitle: string;
}) {
  return (
    <Stack spacing={1}>
      <Typography variant="subtitle1">{runsTitle}</Typography>
      {query.isLoading && <LoadingState label={loadingLabel} />}
      {query.isError && (
        <QueryErrorAlert
          error={query.error}
          subject={runsTitle}
          onRetry={() => void query.refetch()}
        />
      )}
      {query.data !== undefined && (
        <RunsTable
          runs={query.data.runs}
          sourceFilter={sourceFilter}
          onClearSourceFilter={onClearSourceFilter}
        />
      )}
    </Stack>
  );
}

export function IngestionDashboard() {
  const { messages } = useTranslation();
  const runsQuery = useIngestionRuns();
  const trigger = useTriggerIngestionRuns();
  const [sourceFilter, setSourceFilter] = useState<JobSource | null>(null);
  const t = messages.ingestion;

  return (
    <Stack spacing={3} sx={{ maxWidth: 1100 }}>
      <DashboardHeader
        title={t.title}
        buttonLabel={trigger.isPending ? t.running : t.runAll}
        pending={trigger.isPending}
        onRun={() => {
          trigger.mutate({});
        }}
      />
      {trigger.isError && (
        <Alert severity="error">{errorMessage(trigger.error)}</Alert>
      )}
      <SourceCounts
        selectedSource={sourceFilter}
        onSourceChange={setSourceFilter}
      />
      <RunsPanel
        query={runsQuery}
        sourceFilter={sourceFilter}
        onClearSourceFilter={() => {
          setSourceFilter(null);
        }}
        loadingLabel={messages.common.loading}
        runsTitle={t.runsTitle}
      />
    </Stack>
  );
}
