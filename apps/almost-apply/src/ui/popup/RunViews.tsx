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
import type { ApplyRun } from '../../api/types';
import {
  ACTION_LABELS,
  actionsForStatus,
  openOptions,
  type RunAction,
} from './runActions';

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
  const actions = actionsForStatus(run.status);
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
          data-agent-id={`run-action-${kind}`}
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

export function LoadingScreen() {
  return (
    <Box
      role="status"
      aria-live="polite"
      aria-label="Loading"
      sx={{ display: 'flex', justifyContent: 'center', p: 3 }}
    >
      <CircularProgress size={24} aria-hidden />
    </Box>
  );
}

export function SetupPrompt() {
  return (
    <Box sx={{ width: 480, p: 2 }}>
      <Typography variant="h6" component="h1" sx={{ mb: 1 }}>
        Almost Apply
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        Connect to career-hub API first.
      </Alert>
      <Button
        variant="contained"
        onClick={openOptions}
        data-agent-id="button-open-settings"
      >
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
      <Button
        size="small"
        onClick={onRefresh}
        disabled={busy}
        data-agent-id="button-refresh"
      >
        Refresh
      </Button>
    </Stack>
  );
}

export function RunsView({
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
