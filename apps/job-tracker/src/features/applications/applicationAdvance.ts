import type { useUpdateApplication } from '../../services/api/applications';
import {
  type Application,
  type ApplicationStatus,
  type ApplicationUpdate,
  TERMINAL_APPLICATION_STATUSES,
} from '../../services/types/application';
import { useToastStore } from '../../store/toastStore';
import { buildAdvanceUpdate } from './applicationActions';

export interface PendingAdvance {
  applications: Application[];
  target: ApplicationStatus;
}

interface UndoEntry {
  id: number;
  data: ApplicationUpdate;
}

/** @internal The mutateAsync signature of the application-update mutation; specs type mock mutations through it. */
export type MutateAsync = ReturnType<
  typeof useUpdateApplication
>['mutateAsync'];

export function dialogTitle(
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

const UNDO_TOAST_DURATION_MS = 10000;

interface AdvanceActionsDeps {
  mutateAsync: MutateAsync;
  errorMessage: string;
  savedMessage: string;
  undoLabel: string;
  clearSelection: () => void;
  advance: {
    pendingAdvance: PendingAdvance | null;
    setPendingAdvance: (value: PendingAdvance | null) => void;
    actionError: string | null;
    setActionError: (value: string | null) => void;
  };
}

function createUndoOffer(
  { mutateAsync, errorMessage, savedMessage, undoLabel }: AdvanceActionsDeps,
  setActionError: (value: string | null) => void,
) {
  return (snapshots: UndoEntry[]) => {
    useToastStore.getState().push({
      severity: 'success',
      message: savedMessage,
      durationMs: UNDO_TOAST_DURATION_MS,
      action: {
        label: undoLabel,
        onClick: () => {
          void undoAll(snapshots, mutateAsync).then((ok) => {
            if (!ok) {
              setActionError(errorMessage);
            }
          });
        },
      },
    });
  };
}

function buildAdvanceRunner(deps: AdvanceActionsDeps) {
  const { setActionError } = deps.advance;
  const offerUndo = createUndoOffer(deps, setActionError);

  const runAdvance = async (
    apps: Application[],
    target: ApplicationStatus,
    reason?: string,
  ) => {
    const { snapshots, failed } = await advanceAll(
      apps,
      target,
      reason,
      deps.mutateAsync,
    );
    if (failed) {
      setActionError(deps.errorMessage);
    }
    if (snapshots.length > 0) {
      offerUndo(snapshots);
      deps.clearSelection();
    }
  };

  return { runAdvance };
}

export function buildAdvanceActions(deps: AdvanceActionsDeps) {
  const { runAdvance } = buildAdvanceRunner(deps);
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

  return { requestAdvance, confirmPending };
}
