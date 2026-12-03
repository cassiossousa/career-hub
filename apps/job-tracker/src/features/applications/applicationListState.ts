import { useMemo, useState } from 'react';
import type { useApplicationTracker } from '../../services/api/applications';
import type { JobSummary } from '../../services/api/jobs';
import type {
  Application,
  ApplicationStatus,
} from '../../services/types/application';
import type { PendingAdvance, UndoEntry } from './applicationAdvance';

export type ViewMode = 'table' | 'list' | 'board';

export function useListFilters() {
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

export function useSelection() {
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

export function useAdvanceState() {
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

export function useTitleByJobId(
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

export interface JobLookupData {
  titleFor: (app: Application) => string;
  companyForJob: (jobId: number) => string | null;
  summaryForJob: (jobId: number) => JobSummary | null;
}
