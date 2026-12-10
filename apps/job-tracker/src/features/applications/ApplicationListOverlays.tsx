import { resolvePlural } from '@career-hub/i18n';
import { EmptyState } from '@career-hub/ui/components';
import { Alert, Button, Snackbar, Stack } from '@mui/material';
import type { ReactNode } from 'react';
import { SkeletonGrid } from '../../components/AsyncStatus/AsyncStatus';
import { QueryGate } from '../../components/AsyncStatus/QueryStatus';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import type { useApplicationTracker } from '../../services/api/applications';
import type {
  Application,
  ApplicationStatus,
} from '../../services/types/application';
import { AdvanceApplicationDialog } from './AdvanceApplicationDialog';
import { ListHeader } from './ApplicationListToolbar';
import { ApplicationResults } from './ApplicationListViews';
import type { PendingAdvance } from './applicationAdvance';
import { dialogTitle } from './applicationAdvance';
import type {
  JobLookupData,
  useAdvanceState,
  useListFilters,
  useSelection,
} from './applicationListState';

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
        <Button
          color="inherit"
          size="small"
          onClick={onUndo}
          data-agent-id="button-undo"
        >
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

interface ApplicationListViewProps extends JobLookupData {
  filters: ReturnType<typeof useListFilters>;
  query: ReturnType<typeof useApplicationTracker>['applicationsQuery'];
  selection: ReturnType<typeof useSelection>;
  advance: AdvanceWithActions;
  titleByJobId: Map<number, string>;
}

function ListOverlays({
  advance,
  titleFor,
}: {
  advance: AdvanceWithActions;
  titleFor: (app: Application) => string;
}) {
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

export function ApplicationListView({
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
