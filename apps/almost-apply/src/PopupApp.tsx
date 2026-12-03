import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { type ExtensionSettings, getSettings } from './lib/api';
import type { ApplyRun, ApplyRunStatus } from './lib/types';

const INTERESTING = new Set<ApplyRunStatus>([
  'awaiting_fill',
  'filling',
  'filled',
  'ready_for_review',
]);

type RunAction = 'claim' | 'requestFill' | 'openApplication' | 'markSubmitted';

const ACTIONS_BY_STATUS: Partial<Record<ApplyRunStatus, RunAction[]>> = {
  awaiting_fill: ['claim', 'openApplication'],
  ready_for_review: ['requestFill'],
  filled: ['openApplication', 'markSubmitted'],
};

const ACTION_LABELS: Record<RunAction, string> = {
  claim: 'Start fill',
  requestFill: 'Request fill',
  openApplication: 'Open application',
  markSubmitted: 'Mark submitted',
};

interface RunWork {
  work: (runId: number) => Promise<unknown>;
  close?: boolean;
}

const RUN_ACTIONS: Record<RunAction, RunWork> = {
  claim: {
    work: (runId) => send({ type: 'aa:claim', runId }),
    close: true,
  },
  requestFill: {
    work: (runId) =>
      send({ type: 'aa:review', runId, action: 'fill_with_extension' }),
  },
  openApplication: {
    work: async (runId) => {
      const plan = await send<{ applyUrl: string }>({
        type: 'aa:fill-plan',
        runId,
      });
      await browser.tabs.create({ url: plan.applyUrl });
    },
    close: true,
  },
  markSubmitted: {
    work: (runId) =>
      send({ type: 'aa:review', runId, action: 'mark_submitted' }),
  },
};

interface MessageResult {
  error?: string;
}

function isError(value: unknown): value is MessageResult {
  return typeof value === 'object' && value !== null && 'error' in value;
}

async function send<T>(message: Record<string, unknown>): Promise<T> {
  const result: unknown = await browser.runtime.sendMessage(message);
  if (isError(result)) throw new Error(result.error);
  return result as T;
}

function openOptions(): void {
  void browser.runtime.openOptionsPage();
}

function RunHeader({ run }: { run: ApplyRun }) {
  return (
    <Stack direction="row" spacing={1} sx={{ mb: 0.5, alignItems: 'center' }}>
      <Chip label={run.status} size="small" />
      <Typography variant="caption" color="text.secondary">
        #{run.id} | {run.provider}
      </Typography>
    </Stack>
  );
}

function RunError({ text }: { text: string }) {
  return (
    <Typography variant="caption" color="error" sx={{ display: 'block' }}>
      {text}
    </Typography>
  );
}

function RunActions({
  run,
  busy,
  onAction,
}: {
  run: ApplyRun;
  busy: boolean;
  onAction: (kind: RunAction) => void;
}) {
  const actions = ACTIONS_BY_STATUS[run.status] ?? [];
  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      sx={{ mt: 1, flexWrap: 'wrap' }}
    >
      {actions.map((kind) => (
        <Button
          key={kind}
          size="small"
          variant={kind === 'claim' ? 'contained' : 'text'}
          disabled={busy}
          onClick={() => {
            onAction(kind);
          }}
        >
          {ACTION_LABELS[kind]}
        </Button>
      ))}
      {run.status === 'filling' && (
        <Typography variant="caption" color="text.secondary">
          Extension is filling...
        </Typography>
      )}
    </Stack>
  );
}

function RunCard({
  run,
  busy,
  onAction,
}: {
  run: ApplyRun;
  busy: boolean;
  onAction: (kind: RunAction) => void;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, mb: 1 }}>
      <RunHeader run={run} />
      {run.error && <RunError text={run.error} />}
      <RunActions run={run} busy={busy} onAction={onAction} />
    </Paper>
  );
}

function useRuns(settings: ExtensionSettings | null) {
  const [runs, setRuns] = useState<ApplyRun[]>([]);
  const [error, setError] = useState<string | null>(null);

  const fetchRuns = useCallback(async () => {
    try {
      const data = await send<{ runs: ApplyRun[] }>({ type: 'aa:list-runs' });
      setRuns(data.runs.filter((run) => INTERESTING.has(run.status)));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!settings?.apiKey) return;
    await fetchRuns();
  }, [settings, fetchRuns]);

  useEffect(() => {
    // Extension popup: no query layer - settings and runs load once on mount.
    void getSettings().then((loaded) => {
      if (loaded.apiKey) void fetchRuns();
    });
  }, [fetchRuns]);

  return { runs, error, setError, refresh };
}

function LoadingScreen() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
      <CircularProgress size={24} />
    </Box>
  );
}

function SetupPrompt() {
  return (
    <Box sx={{ width: 480, p: 2 }}>
      <Typography variant="h6" component="h1" sx={{ mb: 1 }}>
        Almost Apply
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        Connect to your job tracker API first.
      </Alert>
      <Button variant="contained" onClick={openOptions}>
        Open settings
      </Button>
    </Box>
  );
}

function RunsHeader({
  busy,
  onRefresh,
}: {
  busy: boolean;
  onRefresh: () => void;
}) {
  return (
    <Stack
      direction="row"
      sx={{ mb: 1.5, alignItems: 'center', justifyContent: 'space-between' }}
    >
      <Typography variant="h6" component="h1">
        Almost Apply
      </Typography>
      <Button size="small" onClick={onRefresh} disabled={busy}>
        Refresh
      </Button>
    </Stack>
  );
}

function RunsView({
  runs,
  error,
  busy,
  onRefresh,
  onAction,
}: {
  runs: ApplyRun[];
  error: string | null;
  busy: boolean;
  onRefresh: () => void;
  onAction: (runId: number, kind: RunAction) => void;
}) {
  return (
    <Box sx={{ width: 480, p: 2 }}>
      <RunsHeader busy={busy} onRefresh={onRefresh} />
      {error && (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      )}
      {runs.length === 0 && !error && (
        <Typography variant="body2" color="text.secondary">
          No runs awaiting fill.
        </Typography>
      )}
      {runs.map((run) => (
        <RunCard
          key={run.id}
          run={run}
          busy={busy}
          onAction={(kind) => {
            onAction(run.id, kind);
          }}
        />
      ))}
    </Box>
  );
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
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(null);
      }
    },
    [refresh, setError],
  );

  const act = useCallback(
    (runId: number, kind: RunAction): Promise<void> => {
      const action = RUN_ACTIONS[kind];
      return runAction(runId, () => action.work(runId), action.close ?? false);
    },
    [runAction],
  );

  return { busy, act };
}

export default function App() {
  const [settings, setSettings] = useState<ExtensionSettings | null>(null);
  const { runs, error, setError, refresh } = useRuns(settings);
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
