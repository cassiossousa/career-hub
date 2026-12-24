import { useMemo } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { useApplicationTracker } from '../../services/api/applications';
import type { Application } from '../../services/types/application';
import { ApplicationListView } from './ApplicationListOverlays';
import { buildAdvanceActions } from './applicationAdvance';
import {
  useAdvanceState,
  useListFilters,
  useSelection,
} from './applicationListState';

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
    savedMessage: messages.common.saved,
    undoLabel: messages.common.undo,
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
