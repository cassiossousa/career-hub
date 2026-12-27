import { resolvePlural } from '@career-hub/i18n';
import {
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import { isStaleApplication } from '../../services/applicationStaleness';
import {
  APPLICATION_STATUS_ORDER,
  type Application,
  type ApplicationStatus,
} from '../../services/types/application';
import type { ViewMode } from './applicationListState';

function SelectedCountLabel({ count }: { count: number }) {
  const { messages, locale } = useTranslation();
  return (
    <Typography variant="body2" color="text.secondary">
      {interpolate(
        resolvePlural(messages.applications.selectedCount, count, locale),
        { count: String(count) },
      )}
    </Typography>
  );
}

function BulkStatusSelect({
  value,
  onChange,
  'data-agent-id': agentId,
}: {
  value: ApplicationStatus;
  onChange: (status: ApplicationStatus) => void;
  'data-agent-id'?: string | undefined;
}) {
  const { messages } = useTranslation();
  return (
    <FormControl size="small" sx={{ minWidth: 130 }} data-agent-id={agentId}>
      <InputLabel>{messages.applications.statusLabel}</InputLabel>
      <Select
        label={messages.applications.statusLabel}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        data-agent-id="select-status-label"
      >
        {APPLICATION_STATUS_ORDER.map((status) => (
          <MenuItem key={status} value={status}>
            {messages.applications.status[status]}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function BulkSelectionControls({
  apps,
  view,
  onAdvance,
}: {
  apps: Application[];
  view: ViewMode;
  onAdvance: (apps: Application[], target: ApplicationStatus) => void;
}) {
  const { messages } = useTranslation();
  const [bulkTarget, setBulkTarget] = useState<ApplicationStatus>('applied');
  if (apps.length === 0 || view === 'board') {
    return null;
  }
  return (
    <>
      <SelectedCountLabel count={apps.length} />
      <BulkStatusSelect
        value={bulkTarget}
        onChange={setBulkTarget}
        data-agent-id="bulk-status-select"
      />
      <Button
        size="small"
        variant="contained"
        onClick={() => {
          onAdvance(apps, bulkTarget);
        }}
        data-agent-id="button-move-selected"
      >
        {messages.applications.moveSelected}
      </Button>
    </>
  );
}

function ExportButtons({
  applications,
  titleByJobId,
}: {
  applications: Application[];
  titleByJobId: Map<number, string>;
}) {
  const { messages } = useTranslation();
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        onClick={() => {
          exportApplicationsCsv(applications, titleByJobId);
        }}
        data-agent-id="button-export-csv"
      >
        {messages.applications.exportCsv}
      </Button>
      <Button
        size="small"
        variant="outlined"
        onClick={() => {
          exportApplicationsJson(applications);
        }}
        data-agent-id="button-export-json"
      >
        {messages.applications.exportJson}
      </Button>
    </>
  );
}

function StaleExportControls({
  staleApps,
  applications,
  titleByJobId,
  onMarkStale,
}: {
  staleApps: Application[];
  applications: Application[];
  titleByJobId: Map<number, string>;
  onMarkStale: () => void;
}) {
  const { messages } = useTranslation();
  return (
    <>
      {staleApps.length > 0 && (
        <Button
          size="small"
          variant="outlined"
          color="warning"
          onClick={onMarkStale}
          data-agent-id="button-mark-stale-no-response"
        >
          {messages.applications.markStaleNoResponse} ({staleApps.length})
        </Button>
      )}
      <ExportButtons applications={applications} titleByJobId={titleByJobId} />
    </>
  );
}

export function BulkActionsRow({
  applications,
  selected,
  view,
  titleByJobId,
  onAdvanceSelected,
}: {
  applications: Application[];
  selected: ReadonlySet<number>;
  view: ViewMode;
  titleByJobId: Map<number, string>;
  onAdvanceSelected: (apps: Application[], target: ApplicationStatus) => void;
}) {
  const selectedApps = applications.filter((app) => selected.has(app.id));
  const staleApps = applications.filter((app) => isStaleApplication(app));
  return (
    <Stack
      direction="row"
      sx={{ gap: 1, marginInlineStart: 'auto', flexWrap: 'wrap' }}
    >
      <BulkSelectionControls
        apps={selectedApps}
        view={view}
        onAdvance={onAdvanceSelected}
      />
      <StaleExportControls
        staleApps={staleApps}
        applications={applications}
        titleByJobId={titleByJobId}
        onMarkStale={() => {
          onAdvanceSelected(staleApps, 'no_response');
        }}
      />
    </Stack>
  );
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** @internal exported for white-box export specs only */
export function exportApplicationsCsv(
  applications: Application[],
  titleByJobId: Map<number, string>,
): void {
  const header = [
    'id',
    'jobId',
    'title',
    'status',
    'appliedAt',
    'statusChangedAt',
    'createdAt',
    'notes',
  ];
  const rows = applications.map((app) =>
    [
      app.id,
      app.jobId,
      titleByJobId.get(app.jobId) ?? '',
      app.status satisfies ApplicationStatus,
      app.appliedAt,
      app.statusChangedAt,
      app.createdAt,
      app.notes,
    ]
      .map((value) => {
        const text = value === null ? '' : String(value);
        return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
      })
      .join(','),
  );
  downloadFile(
    `applications-${new Date().toISOString().slice(0, 10)}.csv`,
    [header.join(','), ...rows].join('\n'),
    'text/csv;charset=utf-8',
  );
}

/** @internal exported for white-box export specs only */
export function exportApplicationsJson(applications: Application[]): void {
  downloadFile(
    `applications-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(applications, null, 2),
    'application/json;charset=utf-8',
  );
}
