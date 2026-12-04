import { useCallback, useEffect, useState } from 'react';
import { type ExtensionSettings, getSettings } from '../../api/settings';
import type { ApplyRun } from '../../api/types';
import { send } from '../../messaging/client';
import { LoadingScreen, RunsView, SetupPrompt } from './RunViews';
import {
  closesAfter,
  INTERESTING_RUN_STATUSES,
  type RunAction,
  runActionWork,
} from './runActions';

function useRuns() {
  const [runs, setRuns] = useState<ApplyRun[]>([]);
  const [runError, setRunError] = useState<string | null>(null);

  const fetchRuns = useCallback(async () => {
    try {
      const data = await send<{ runs: ApplyRun[] }>({ type: 'aa:list-runs' });
      setRuns(
        data.runs.filter((run) => INTERESTING_RUN_STATUSES.has(run.status)),
      );
      setRunError(null);
    } catch (error) {
      setRunError(error instanceof Error ? error.message : String(error));
    }
  }, []);

  const refresh = useCallback(async () => {
    await fetchRuns();
  }, [fetchRuns]);

  useEffect(() => {
    // Extension popup: no query layer - settings and runs load once on mount.
    void getSettings().then((loaded) => {
      if (loaded.apiKey) void fetchRuns();
    });
  }, [fetchRuns]);

  return { runs, error: runError, setError: setRunError, refresh };
}

function useRunActions(
  refresh: () => Promise<unknown>,
  setError: (message: string) => void,
) {
  const [busy, setBusy] = useState<number | null>(null);

  const runAction = useCallback(
    async (
      runId: number,
      work: () => Promise<unknown>,
      closeAfter = false,
    ): Promise<void> => {
      setBusy(runId);
      try {
        await work();
        if (closeAfter) {
          window.close();
        } else {
          await refresh();
        }
      } catch (error) {
        setError(error instanceof Error ? error.message : String(error));
      } finally {
        setBusy(null);
      }
    },
    [refresh, setError],
  );

  const act = useCallback(
    (runId: number, kind: RunAction): Promise<void> =>
      runAction(runId, () => runActionWork(kind)(runId), closesAfter(kind)),
    [runAction],
  );

  return { busy, act };
}

export function App() {
  const [settings, setSettings] = useState<ExtensionSettings | null>(null);
  const { runs, error, setError, refresh } = useRuns();
  const { busy, act } = useRunActions(refresh, setError);

  useEffect(() => {
    void getSettings().then(setSettings);
  }, []);

  if (settings === null) return <LoadingScreen />;
  if (!settings.apiKey) return <SetupPrompt />;

  return (
    <RunsView
      runs={runs}
      error={error}
      busy={busy !== null}
      onRefresh={() => void refresh()}
      onAction={(runId, kind) => void act(runId, kind)}
    />
  );
}
