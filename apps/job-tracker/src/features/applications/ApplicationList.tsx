import { resolvePlural } from '@career-hub/i18n';
import {
  Alert,
  Button,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { type ReactNode, useMemo, useState } from 'react';
import {
  EmptyState,
  QueryGate,
  SkeletonGrid,
} from '../../components/AsyncStatus/AsyncStatus';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import {
  useApplicationTracker,
  type useUpdateApplication,
} from '../../services/api/applications';
import type { JobSummary } from '../../services/api/jobs';
import { isStaleApplication } from '../../services/applicationStaleness';
import {
  APPLICATION_STATUS_ORDER,
  type Application,
  type ApplicationStatus,
  type ApplicationUpdate,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';
import { AdvanceApplicationDialog } from './AdvanceApplicationDialog';
import { ApplicationBoard } from './ApplicationBoard';
import { ApplicationCard } from './ApplicationCard';
import { ApplicationTable } from './ApplicationTable';
import { buildAdvanceUpdate } from './applicationActions';
import {
  exportApplicationsCsv,
  exportApplicationsJson,
} from './exportApplications';

interface PendingAdvance {
  applications: Application[];
  target: ApplicationStatus;
}

interface UndoEntry {
  id: number;
  data: ApplicationUpdate;
}

type ViewMode = 'table' | 'list' | 'board';

type MutateAsync = ReturnType<typeof useUpdateApplication>['mutateAsync'];

function dialogTitle(
  pending: PendingAdvance | null,
  titleFor: (app: Application) => string,
  bulkLabelFor: (count: number) => string,
): string {
  if (pending === null) return '';
  if (pending.applications.length === 1) {
    const first = pending.applications[0];
    return first === undefined ? '' : titleFor(first);
  }
  return bulkLabelFor(pending.applications.length);
}

async function advanceAll(
  apps: Application[],
  target: ApplicationStatus,
  reason: string | undefined,
  mutateAsync: MutateAsync,
): Promise<{ snapshots: UndoEntry[]; failed: boolean }> {
  const snapshots: UndoEntry[] = [];
  try {
    for (const app of apps) {
      const data = buildAdvanceUpdate(app, target, { reason });
      if (data === null) continue;
      await mutateAsync({ id: app.id, data });
      snapshots.push({
        id: app.id,
        data: {
          status: app.status,
          appliedAt: app.appliedAt,
          notes: app.notes,
        },
      });
    }
    return { snapshots, failed: false };
  } catch {
    return { snapshots, failed: true };
  }
}

async function undoAll(entries: UndoEntry[], mutateAsync: MutateAsync) {
  try {
    for (const entry of entries) {
      await mutateAsync({ id: entry.id, data: entry.data });
    }
    return true;
  } catch {
    return false;
  }
}

function useListFilters() {
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [followUpFilter, setFollowUpFilter] = useState<'' | 'due' | 'upcoming'>(
    '',
  );
  const [view, setView] = useState<ViewMode>('table');
  return {
    statusFilter,
    setStatusFilter,
    followUpFilter,
    setFollowUpFilter,
    view,
    setView,
  };
}

function useSelection() {
  const [selected, setSelected] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const toggleSelect = (id: number) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  return { selected, setSelected, toggleSelect };
}

function useAdvanceState() {
  const [pendingAdvance, setPendingAdvance] = useState<PendingAdvance | null>(
    null,
  );
  const [undoEntries, setUndoEntries] = useState<UndoEntry[] | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  return {
    pendingAdvance,
    setPendingAdvance,
    undoEntries,
    setUndoEntries,
    actionError,
    setActionError,
  };
}

interface AdvanceActionsDeps {
  mutateAsync: MutateAsync;
  errorMessage: string;
  clearSelection: () => void;
  advance: ReturnType<typeof useAdvanceState>;
}

function buildAdvanceRunner({
  mutateAsync,
  errorMessage,
  clearSelection,
  advance,
}: AdvanceActionsDeps) {
  const { setUndoEntries, setActionError } = advance;

  const runAdvance = async (
    apps: Application[],
    target: ApplicationStatus,
    reason?: string,
  ) => {
    const { snapshots, failed } = await advanceAll(
      apps,
      target,
      reason,
      mutateAsync,
    );
    if (failed) {
      setActionError(errorMessage);
    }
    if (snapshots.length > 0) {
      setUndoEntries(snapshots);
      clearSelection();
    }
  };

  const runUndo = async () => {
    const entries = advance.undoEntries ?? [];
    setUndoEntries(null);
    const ok = await undoAll(entries, mutateAsync);
    if (!ok) {
      setActionError(errorMessage);
    }
  };

  return { runAdvance, runUndo };
}

function buildAdvanceActions(deps: AdvanceActionsDeps) {
  const { runAdvance, runUndo } = buildAdvanceRunner(deps);
  const { setPendingAdvance } = deps.advance;

  const requestAdvance = (apps: Application[], target: ApplicationStatus) => {
    const actionable = apps.filter((app) => app.status !== target);
    if (actionable.length === 0) return;
    if (TERMINAL_APPLICATION_STATUSES.has(target)) {
      setPendingAdvance({ applications: actionable, target });
    } else {
      void runAdvance(actionable, target);
    }
  };

  const confirmPending = (reason: string | undefined) => {
    const pending = deps.advance.pendingAdvance;
    setPendingAdvance(null);
    if (pending !== null) {
      void runAdvance(pending.applications, pending.target, reason);
    }
  };

  return { requestAdvance, confirmPending, runUndo };
}

function StatusFilterSelect({
  value,
  onChange,
}: {
  value: ApplicationStatus | '';
  onChange: (value: ApplicationStatus | '') => void;
}) {
  const { messages } = useTranslation();
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <InputLabel>{messages.applications.statusLabel}</InputLabel>
      <Select
        label={messages.applications.statusLabel}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        <MenuItem value="">{messages.applications.filterAll}</MenuItem>
        {APPLICATION_STATUS_ORDER.map((status) => (
          <MenuItem key={status} value={status}>
            {messages.applications.status[status]}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function FollowUpFilterSelect({
  value,
  onChange,
}: {
  value: '' | 'due' | 'upcoming';
  onChange: (value: '' | 'due' | 'upcoming') => void;
}) {
  const { messages } = useTranslation();
  return (
    <FormControl size="small" sx={{ minWidth: 140 }}>
      <InputLabel>{messages.applications.followUp}</InputLabel>
      <Select
        label={messages.applications.followUp}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        <MenuItem value="">{messages.applications.filterAll}</MenuItem>
        <MenuItem value="due">{messages.applications.followUpDue}</MenuItem>
        <MenuItem value="upcoming">
          {messages.applications.followUpUpcoming}
        </MenuItem>
      </Select>
    </FormControl>
  );
}

function ViewToggle({
  view,
  onChange,
}: {
  view: ViewMode;
  onChange: (view: ViewMode) => void;
}) {
  const { messages } = useTranslation();
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={view}
      onChange={(_, next: ViewMode | null) => {
        if (next !== null) onChange(next);
      }}
    >
      <ToggleButton value="table">
        {messages.applications.viewTable}
      </ToggleButton>
      <ToggleButton value="list">{messages.applications.viewList}</ToggleButton>
      <ToggleButton value="board">
        {messages.applications.viewBoard}
      </ToggleButton>
    </ToggleButtonGroup>
  );
}

function ListToolbar({
  filters,
}: {
  filters: ReturnType<typeof useListFilters>;
}) {
  return (
    <Stack
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
    >
      <StatusFilterSelect
        value={filters.statusFilter}
        onChange={filters.setStatusFilter}
      />
      <FollowUpFilterSelect
        value={filters.followUpFilter}
        onChange={filters.setFollowUpFilter}
      />
      <ViewToggle view={filters.view} onChange={filters.setView} />
    </Stack>
  );
}

function ListHeader({
  filters,
}: {
  filters: ReturnType<typeof useListFilters>;
}) {
  const { messages } = useTranslation();
  return (
    <Stack
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
    >
      <Typography component="h1" variant="h5" sx={{ flexGrow: 1 }}>
        {messages.applications.title}
      </Typography>
      <ListToolbar filters={filters} />
    </Stack>
  );
}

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

function BulkActionsRow({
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

function ApplicationCardGrid({
  applications,
  selected,
  titleFor,
  companyForJob,
  onToggleSelect,
  onRequestAdvance,
}: {
  applications: Application[];
  selected: ReadonlySet<number>;
  titleFor: (app: Application) => string;
  companyForJob: (jobId: number) => string | null;
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}) {
  return (
    <Grid container spacing={2}>
      {applications.map((app) => (
        <Grid size={{ xs: 12, md: 6 }} key={app.id}>
          <ApplicationCard
            application={app}
            title={titleFor(app)}
            company={companyForJob(app.jobId)}
            selected={selected.has(app.id)}
            onToggleSelect={onToggleSelect}
            onRequestAdvance={onRequestAdvance}
          />
        </Grid>
      ))}
    </Grid>
  );
}

interface ApplicationViewHandlers {
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (
    application: Application,
    target: ApplicationStatus,
  ) => void;
}

interface ApplicationViewsProps extends ApplicationViewHandlers {
  view: ViewMode;
  applications: Application[];
  selected: ReadonlySet<number>;
  titleFor: (app: Application) => string;
  companyForJob: (jobId: number) => string | null;
  summaryForJob: (jobId: number) => JobSummary | null;
}

function ApplicationViews({
  view,
  applications,
  selected,
  titleFor,
  companyForJob,
  summaryForJob,
  onToggleSelect,
  onRequestAdvance,
}: ApplicationViewsProps) {
  if (view === 'board') {
    return (
      <ApplicationBoard
        applications={applications}
        onMove={(app, target) => {
          onRequestAdvance(app, target);
        }}
      />
    );
  }
  if (view === 'table') {
    return (
      <ApplicationTable
        applications={applications}
        selected={selected}
        titleFor={titleFor}
        summaryForJob={summaryForJob}
        onToggleSelect={onToggleSelect}
        onRequestAdvance={onRequestAdvance}
      />
    );
  }
  return (
    <ApplicationCardGrid
      applications={applications}
      selected={selected}
      titleFor={titleFor}
      companyForJob={companyForJob}
      onToggleSelect={onToggleSelect}
      onRequestAdvance={onRequestAdvance}
    />
  );
}

interface ApplicationResultsProps {
  applications: Application[];
  total: number;
  view: ViewMode;
  selected: ReadonlySet<number>;
  titleFor: (app: Application) => string;
  companyForJob: (jobId: number) => string | null;
  summaryForJob: (jobId: number) => JobSummary | null;
  titleByJobId: Map<number, string>;
  onToggleSelect: (id: number) => void;
  onRequestAdvance: (apps: Application[], target: ApplicationStatus) => void;
}

function ResultsHeader({
  total,
  actions,
}: {
  total: number;
  actions: ReactNode;
}) {
  const { messages } = useTranslation();
  return (
    <Stack
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
    >
      <Typography component="h2" variant="h6">
        {messages.applications.title} ({total})
      </Typography>
      {actions}
    </Stack>
  );
}

function ApplicationResults({
  applications,
  total,
  view,
  selected,
  titleFor,
  companyForJob,
  summaryForJob,
  titleByJobId,
  onToggleSelect,
  onRequestAdvance,
}: ApplicationResultsProps) {
  return (
    <Stack spacing={2}>
      <ResultsHeader
        total={total}
        actions={
          <BulkActionsRow
            applications={applications}
            selected={selected}
            view={view}
            titleByJobId={titleByJobId}
            onAdvanceSelected={onRequestAdvance}
          />
        }
      />
      <ApplicationViews
        view={view}
        applications={applications}
        selected={selected}
        titleFor={titleFor}
        companyForJob={companyForJob}
        summaryForJob={summaryForJob}
        onToggleSelect={onToggleSelect}
        onRequestAdvance={(app, target) => {
          onRequestAdvance([app], target);
        }}
      />
    </Stack>
  );
}

function ActionErrorAlert({
  error,
  onClose,
}: {
  error: string | null;
  onClose: () => void;
}) {
  if (error === null) {
    return null;
  }
  return (
    <Alert severity="error" onClose={onClose}>
      {error}
    </Alert>
  );
}

function ResultsGate({
  query,
  empty,
  loading,
  children,
}: {
  query: ReturnType<typeof useApplicationTracker>['applicationsQuery'];
  empty: ReactNode;
  loading: ReactNode;
  children: (page: { applications: Application[]; total: number }) => ReactNode;
}) {
  const { messages } = useTranslation();
  return (
    <QueryGate
      query={query}
      subject={messages.applications.title}
      isEmpty={(page) => page.applications.length === 0}
      empty={empty}
      loading={loading}
    >
      {children}
    </QueryGate>
  );
}

function AdvanceDialog({
  pendingAdvance,
  titleFor,
  onConfirm,
  onCancel,
}: {
  pendingAdvance: PendingAdvance | null;
  titleFor: (app: Application) => string;
  onConfirm: (reason: string | undefined) => void;
  onCancel: () => void;
}) {
  const { messages, locale } = useTranslation();
  const bulkLabelFor = (count: number): string =>
    interpolate(
      resolvePlural(messages.applications.bulkAdvanceLabel, count, locale),
      { count: String(count) },
    );
  return (
    <AdvanceApplicationDialog
      open={pendingAdvance !== null}
      title={dialogTitle(pendingAdvance, titleFor, bulkLabelFor)}
      target={pendingAdvance?.target ?? 'rejected'}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

function UndoSnackbar({
  open,
  onClose,
  onUndo,
}: {
  open: boolean;
  onClose: () => void;
  onUndo: () => void;
}) {
  const { messages } = useTranslation();
  return (
    <Snackbar
      open={open}
      onClose={onClose}
      message={messages.common.saved}
      action={
        <Button color="inherit" size="small" onClick={onUndo}>
          {messages.common.undo}
        </Button>
      }
    />
  );
}

type AdvanceWithActions = ReturnType<typeof useAdvanceState> & {
  requestAdvance: (apps: Application[], target: ApplicationStatus) => void;
  confirmPending: (reason: string | undefined) => void;
  runUndo: () => Promise<void>;
};

interface ApplicationListViewProps {
  filters: ReturnType<typeof useListFilters>;
  query: ReturnType<typeof useApplicationTracker>['applicationsQuery'];
  selection: ReturnType<typeof useSelection>;
  advance: AdvanceWithActions;
  titleFor: (app: Application) => string;
  companyForJob: (jobId: number) => string | null;
  summaryForJob: (jobId: number) => JobSummary | null;
  titleByJobId: Map<number, string>;
}

interface ListOverlaysProps {
  advance: AdvanceWithActions;
  titleFor: (app: Application) => string;
}

function ListOverlays({ advance, titleFor }: ListOverlaysProps) {
  return (
    <>
      <ActionErrorAlert
        error={advance.actionError}
        onClose={() => {
          advance.setActionError(null);
        }}
      />
      <AdvanceDialog
        pendingAdvance={advance.pendingAdvance}
        titleFor={titleFor}
        onConfirm={advance.confirmPending}
        onCancel={() => {
          advance.setPendingAdvance(null);
        }}
      />
      <UndoSnackbar
        open={advance.undoEntries !== null}
        onClose={() => {
          advance.setUndoEntries(null);
        }}
        onUndo={() => {
          void advance.runUndo();
        }}
      />
    </>
  );
}

function ApplicationListView({
  filters,
  query,
  selection,
  advance,
  titleFor,
  companyForJob,
  summaryForJob,
  titleByJobId,
}: ApplicationListViewProps) {
  const { messages } = useTranslation();
  return (
    <Stack spacing={2}>
      <ListHeader filters={filters} />
      <ResultsGate
        query={query}
        empty={<EmptyState title={messages.applications.noApplications} />}
        loading={<SkeletonGrid variant="card" count={4} />}
      >
        {(page) => (
          <ApplicationResults
            applications={page.applications}
            total={page.total}
            view={filters.view}
            selected={selection.selected}
            titleFor={titleFor}
            companyForJob={companyForJob}
            summaryForJob={summaryForJob}
            titleByJobId={titleByJobId}
            onToggleSelect={selection.toggleSelect}
            onRequestAdvance={advance.requestAdvance}
          />
        )}
      </ResultsGate>
      <ListOverlays advance={advance} titleFor={titleFor} />
    </Stack>
  );
}

function useTitleByJobId(
  jobSummaries: ReturnType<typeof useApplicationTracker>['jobSummaries'],
) {
  return useMemo(
    () =>
      new Map(
        [...jobSummaries.entries()].map(([id, summary]) => [id, summary.title]),
      ),
    [jobSummaries],
  );
}

export function ApplicationList() {
  const { messages } = useTranslation();
  const filters = useListFilters();
  const selection = useSelection();
  const advance = useAdvanceState();
  const {
    applicationsQuery,
    updateApplication,
    jobSummaries,
    titleForJob,
    companyForJob,
    summaryForJob,
  } = useApplicationTracker(messages.applications.jobFallback, {
    status: filters.statusFilter === '' ? undefined : filters.statusFilter,
    followUp:
      filters.followUpFilter === '' ? undefined : filters.followUpFilter,
  });
  const actions = buildAdvanceActions({
    mutateAsync: updateApplication.mutateAsync,
    errorMessage: messages.common.error,
    clearSelection: () => {
      selection.setSelected(new Set());
    },
    advance,
  });

  const titleFor = (app: Application) => titleForJob(app.jobId);
  const titleByJobId = useTitleByJobId(jobSummaries);

  return (
    <ApplicationListView
      filters={filters}
      query={applicationsQuery}
      selection={selection}
      advance={{ ...advance, ...actions }}
      titleFor={titleFor}
      companyForJob={companyForJob}
      summaryForJob={summaryForJob}
      titleByJobId={titleByJobId}
    />
  );
}
