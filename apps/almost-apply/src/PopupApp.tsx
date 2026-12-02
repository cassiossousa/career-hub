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
import type { ApplyRun } from './lib/types';

const INTERESTING = new Set([
  'awaiting_fill',
  'filling',
  'filled',
  'ready_for_review',
]);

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

function RunCard({
  run,
  busy,
  onClaim,
  onRequestFill,
  onOpenApplication,
  onMarkSubmitted,
}: {
  run: ApplyRun;
  busy: boolean;
  onClaim: () => void;
  onRequestFill: () => void;
  onOpenApplication: () => void;
  onMarkSubmitted: () => void;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, mb: 1 }}>
      <Stack direction="row" spacing={1} sx={{ mb: 0.5, alignItems: 'center' }}>
        <Chip label={run.status} size="small" />
        <Typography variant="caption" color="text.secondary">
          #{run.id} · {run.provider}
        </Typography>
      </Stack>
      {run.error && (
        <Typography variant="caption" color="error" sx={{ display: 'block' }}>
          {run.error}
        </Typography>
      )}
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ mt: 1, flexWrap: 'wrap' }}
      >
        {run.status === 'awaiting_fill' && (
          <Button
            variant="contained"
            size="small"
            disabled={busy}
            onClick={onClaim}
          >
            Start fill
          </Button>
        )}
        {run.status === 'ready_for_review' && (
          <Button size="small" disabled={busy} onClick={onRequestFill}>
            Request fill
          </Button>
        )}
        {(run.status === 'filled' || run.status === 'awaiting_fill') && (
          <Button size="small" disabled={busy} onClick={onOpenApplication}>
            Open application
          </Button>
        )}
        {run.status === 'filled' && (
          <Button size="small" disabled={busy} onClick={onMarkSubmitted}>
            Mark submitted
          </Button>
        )}
        {run.status === 'filling' && (
          <Typography variant="caption" color="text.secondary">
            Extension is filling…
          </Typography>
        )}
      </Stack>
    </Paper>
  );
}

export default function App() {
  const [settings, setSettings] = useState<ExtensionSettings | null>(null);
  const [runs, setRuns] = useState<ApplyRun[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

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
    // Extension popup: no query layer — settings and runs load once on mount.
    void getSettings().then((loaded) => {
      setSettings(loaded);
      if (loaded.apiKey) void fetchRuns();
    });
  }, [fetchRuns]);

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
    [refresh],
  );

  function claim(runId: number): Promise<void> {
    return runAction(runId, () => send({ type: 'aa:claim', runId }), true);
  }

  function requestFill(runId: number): Promise<void> {
    return runAction(runId, () =>
      send({ type: 'aa:review', runId, action: 'fill_with_extension' }),
    );
  }

  function openApplication(runId: number): Promise<void> {
    return runAction(
      runId,
      async () => {
        const plan = await send<{ applyUrl: string }>({
          type: 'aa:fill-plan',
          runId,
        });
        await browser.tabs.create({ url: plan.applyUrl });
      },
      true,
    );
  }

  function markSubmitted(runId: number): Promise<void> {
    return runAction(runId, () =>
      send({ type: 'aa:review', runId, action: 'mark_submitted' }),
    );
  }

  if (settings === null) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }
  if (!settings.apiKey) {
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

  return (
    <Box sx={{ width: 480, p: 2 }}>
      <Stack
        direction="row"
        sx={{ mb: 1.5, alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Typography variant="h6" component="h1">
          Almost Apply
        </Typography>
        <Button
          size="small"
          onClick={() => void refresh()}
          disabled={busy !== null}
        >
          Refresh
        </Button>
      </Stack>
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
          busy={busy !== null}
          onClaim={() => void claim(run.id)}
          onRequestFill={() => void requestFill(run.id)}
          onOpenApplication={() => void openApplication(run.id)}
          onMarkSubmitted={() => void markSubmitted(run.id)}
        />
      ))}
    </Box>
  );
}
