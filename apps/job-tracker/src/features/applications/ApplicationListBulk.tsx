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
import {
  exportApplicationsCsv,
  exportApplicationsJson,
} from './exportApplications';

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
      <FormControl size="small" sx={{ minWidth: 130 }}>
        <InputLabel>{messages.applications.statusLabel}</InputLabel>
        <Select
          label={messages.applications.statusLabel}
          value={bulkTarget}
          onChange={(e) => {
            setBulkTarget(e.target.value);
          }}
        >
          {APPLICATION_STATUS_ORDER.map((status) => (
            <MenuItem key={status} value={status}>
              {messages.applications.status[status]}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <Button
        size="small"
        variant="contained"
        onClick={() => {
          onAdvance(apps, bulkTarget);
        }}
      >
        {messages.applications.moveSelected}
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
        >
          {messages.applications.markStaleNoResponse} ({staleApps.length})
        </Button>
      )}
      <Button
        size="small"
        variant="outlined"
        onClick={() => {
          exportApplicationsCsv(applications, titleByJobId);
        }}
      >
        {messages.applications.exportCsv}
      </Button>
      <Button
        size="small"
        variant="outlined"
        onClick={() => {
          exportApplicationsJson(applications);
        }}
      >
        {messages.applications.exportJson}
      </Button>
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
    <Stack direction="row" sx={{ gap: 1, marginInlineStart: 'auto' }}>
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
