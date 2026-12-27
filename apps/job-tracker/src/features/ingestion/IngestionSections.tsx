import { EmptyState, StatusChip, ToggleChip } from '@career-hub/ui/components';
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
  Typography,
} from '@mui/material';
import type { Theme } from '@mui/material/styles';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { useJobStats } from '../../services/api/jobs';
import type {
  IngestionRun,
  IngestionRunStatus,
} from '../../services/types/ingestion';
import type { JobSource } from '../../services/types/job';
import { JOB_SOURCES } from '../../services/types/job';
import type { Translation } from '../../types/i18n';

const STATUS_COLORS: Record<
  IngestionRunStatus,
  'success' | 'warning' | 'error'
> = {
  succeeded: 'success',
  partial: 'warning',
  failed: 'error',
};

interface SourceCountsProps {
  selectedSource: JobSource | null;
  onSourceChange: (source: JobSource | null) => void;
}

export function SourceCounts({
  selectedSource,
  onSourceChange,
}: SourceCountsProps) {
  const { messages } = useTranslation();
  const statsQuery = useJobStats();
  const bySource = statsQuery.data?.bySource ?? {};

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle1">
        {messages.ingestion.jobsBySource}
      </Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        {JOB_SOURCES.map((source) => {
          const active = selectedSource === source;
          return (
            <ToggleChip
              key={source}
              label={`${messages.jobs.sources[source]}: ${bySource[source] ?? 0}`}
              active={active}
              onToggle={() => {
                onSourceChange(active ? null : source);
              }}
            />
          );
        })}
      </Stack>
    </Stack>
  );
}

function NoRunsForSource({
  title,
  actionLabel,
  onClear,
}: {
  title: string;
  actionLabel: string;
  onClear: () => void;
}) {
  return (
    <EmptyState
      title={title}
      action={
        <Button
          variant="outlined"
          size="small"
          onClick={onClear}
          data-agent-id="button-action-label"
        >
          {actionLabel}
        </Button>
      }
    />
  );
}

interface RunsTableProps {
  runs: IngestionRun[];
  sourceFilter: JobSource | null;
  onClearSourceFilter: () => void;
}

function RunsTableHead({
  columns,
}: {
  columns: Translation['ingestion']['columns'];
}) {
  return (
    <TableHead>
      <TableRow>
        <TableCell>{columns.started}</TableCell>
        <TableCell>{columns.source}</TableCell>
        <TableCell>{columns.status}</TableCell>
        <TableCell align="right">{columns.fetched}</TableCell>
        <TableCell align="right">{columns.inserted}</TableCell>
        <TableCell align="right">{columns.updated}</TableCell>
        <TableCell align="right">{columns.failed}</TableCell>
        <TableCell>{columns.error}</TableCell>
      </TableRow>
    </TableHead>
  );
}

function RunRow({
  run,
  locale,
  sourceLabel,
  statusLabel,
}: {
  run: IngestionRun;
  locale: string;
  sourceLabel: string;
  statusLabel: string;
}) {
  return (
    <TableRow>
      <TableCell>{new Date(run.startedAt).toLocaleString(locale)}</TableCell>
      <TableCell>{sourceLabel}</TableCell>
      <TableCell>
        <StatusChip color={STATUS_COLORS[run.status]} label={statusLabel} />
      </TableCell>
      <TableCell align="right">{run.fetched}</TableCell>
      <TableCell align="right">{run.inserted}</TableCell>
      <TableCell align="right">{run.updated}</TableCell>
      <TableCell align="right">{run.failed}</TableCell>
      <TableCell
        sx={{
          maxWidth: 280,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {run.error ?? ''}
      </TableCell>
    </TableRow>
  );
}

const RUNS_TABLE_SX = (theme: Theme) => ({
  minWidth: theme.breakpoints.values[DATA_TABLE_MIN_WIDTHS.default],
});

export function RunsTable({
  runs,
  sourceFilter,
  onClearSourceFilter,
}: RunsTableProps) {
  const { messages, locale } = useTranslation();
  const t = messages.ingestion;

  if (runs.length === 0) {
    return <EmptyState title={t.noRuns} />;
  }

  const visibleRuns =
    sourceFilter === null
      ? runs
      : runs.filter((run) => run.source === sourceFilter);

  if (visibleRuns.length === 0 && sourceFilter !== null) {
    return (
      <NoRunsForSource
        title={interpolate(t.noRunsForSource, {
          source: messages.jobs.sources[sourceFilter],
        })}
        actionLabel={t.showAllSources}
        onClear={onClearSourceFilter}
      />
    );
  }

  return (
    <TableContainer>
      <Table size="small" sx={RUNS_TABLE_SX}>
        <RunsTableHead columns={t.columns} />
        <TableBody>
          {visibleRuns.map((run) => (
            <RunRow
              key={run.id}
              run={run}
              locale={locale}
              sourceLabel={messages.jobs.sources[run.source]}
              statusLabel={t.status[run.status]}
            />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
