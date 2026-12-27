import { EmptyState, PageHeader } from '@career-hub/ui/components';
import { DATA_TABLE_MIN_WIDTHS } from '@career-hub/ui/theme';
import {
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
} from '@mui/material';
import type { Theme } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { ApplyRunStatusChip } from '../../components/ApplyRunStatusChip/ApplyRunStatusChip';
import { QueryGate } from '../../components/AsyncStatus/QueryStatus';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { useApplyRuns } from '../../services/api/applyRuns';
import { type JobSummary, useJobSummariesFor } from '../../services/api/jobs';
import {
  APPLY_RUN_STATUSES,
  type ApplyRun,
  type ApplyRunStatus,
} from '../../services/types/applyRun';
import type { Translation } from '../../types/i18n';

const ALL_STATUSES = 'all';
type StatusFilter = ApplyRunStatus | typeof ALL_STATUSES;

interface StatusChip {
  value: StatusFilter;
  label: string;
}

function statusChips(
  allLabel: string,
  statusLabels: Record<ApplyRunStatus, string>,
): StatusChip[] {
  return [
    { value: ALL_STATUSES, label: allLabel },
    ...APPLY_RUN_STATUSES.map((status) => ({
      value: status,
      label: statusLabels[status],
    })),
  ];
}

function StatusFilterChips({
  value,
  onChange,
  allLabel,
  statusLabels,
  'data-agent-id': agentId,
}: {
  value: StatusFilter;
  onChange: (value: StatusFilter) => void;
  allLabel: string;
  statusLabels: Record<ApplyRunStatus, string>;
  'data-agent-id'?: string | undefined;
}) {
  const chips = statusChips(allLabel, statusLabels);
  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      sx={{ flexWrap: 'wrap' }}
      role="group"
      aria-label={allLabel}
      data-agent-id={agentId}
    >
      {chips.map((chip) => (
        <ToggleButton
          key={chip.value}
          size="small"
          value={chip.value}
          selected={value === chip.value}
          onChange={() => {
            onChange(value === chip.value ? ALL_STATUSES : chip.value);
          }}
          data-agent-id={`status-filter-${chip.value}`}
        >
          {chip.label}
        </ToggleButton>
      ))}
    </Stack>
  );
}

function ApplyRunRow({
  run,
  summary,
  locale,
  providerLabel,
  jobFallback,
}: {
  run: ApplyRun;
  summary: JobSummary | undefined;
  locale: string;
  providerLabel: string;
  jobFallback: string;
}) {
  return (
    <TableRow hover>
      <TableCell>
        <RouterLink to={routePaths.applyRun(String(run.id))}>
          {summary?.title ??
            interpolate(jobFallback, { id: String(run.jobId) })}
        </RouterLink>
      </TableCell>
      <TableCell>{summary?.company ?? '-'}</TableCell>
      <TableCell>{providerLabel}</TableCell>
      <TableCell>
        <ApplyRunStatusChip status={run.status} />
      </TableCell>
      <TableCell>{run.attempt}</TableCell>
      <TableCell>{new Date(run.updatedAt).toLocaleString(locale)}</TableCell>
    </TableRow>
  );
}

const RUNS_TABLE_SX = (theme: Theme) => ({
  minWidth: theme.breakpoints.values[DATA_TABLE_MIN_WIDTHS.default],
});

function ApplyRunsTable({
  runs,
  jobSummaries,
  locale,
  messages,
}: {
  runs: ApplyRun[];
  jobSummaries: Map<number, JobSummary>;
  locale: string;
  messages: Translation;
}) {
  const t = messages.apply;
  return (
    <TableContainer>
      <Table size="small" sx={RUNS_TABLE_SX}>
        <TableHead>
          <TableRow>
            <TableCell>{t.columns.job}</TableCell>
            <TableCell>{t.columns.company}</TableCell>
            <TableCell>{t.columns.provider}</TableCell>
            <TableCell>{t.columns.status}</TableCell>
            <TableCell>{t.columns.attempt}</TableCell>
            <TableCell>{t.columns.updated}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {runs.map((run) => (
            <ApplyRunRow
              key={run.id}
              run={run}
              summary={jobSummaries.get(run.jobId)}
              locale={locale}
              providerLabel={t.providers[run.provider]}
              jobFallback={messages.applications.jobFallback}
            />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function ApplyQueueHeader({
  statusFilter,
  onStatusFilterChange,
}: {
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
}) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={1.5}>
      <PageHeader title={messages.apply.title} />
      <StatusFilterChips
        value={statusFilter}
        onChange={onStatusFilterChange}
        allLabel={messages.apply.allStatuses}
        statusLabels={messages.apply.status}
        data-agent-id="status-filter-chips"
      />
    </Stack>
  );
}

function QueueEmptyState() {
  const { messages } = useTranslation();
  return (
    <EmptyState
      title={messages.apply.empty}
      action={
        <Button
          component={RouterLink}
          to={routePaths.jobs}
          variant="contained"
          size="small"
          data-agent-id="button-browse-jobs"
        >
          {messages.apply.browseJobs}
        </Button>
      }
    />
  );
}

export function ApplyQueue() {
  const { locale, messages } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(ALL_STATUSES);
  const status = statusFilter === ALL_STATUSES ? undefined : statusFilter;
  const runsQuery = useApplyRuns({ status });
  const runJobIds = useMemo(
    () => runsQuery.data?.runs.map((run) => run.jobId) ?? [],
    [runsQuery.data],
  );
  const jobSummaries = useJobSummariesFor(runJobIds);

  return (
    <Stack spacing={2}>
      <ApplyQueueHeader
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
      />
      <QueryGate
        query={runsQuery}
        subject={messages.apply.title}
        isEmpty={(page) => page.runs.length === 0}
        empty={<QueueEmptyState />}
      >
        {(page) => (
          <ApplyRunsTable
            runs={page.runs}
            jobSummaries={jobSummaries}
            locale={locale}
            messages={messages}
          />
        )}
      </QueryGate>
    </Stack>
  );
}
