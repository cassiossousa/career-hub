import {
  Alert,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import {
  DEFAULT_API_BASE_URL,
  type ExtensionSettings,
  getSettings,
  saveSettings,
  testConnection,
} from './lib/api';
import {
  describeConnectionError,
  runSettingsSave,
  type SaveFlowResult,
} from './lib/optionsFlow';

interface Status {
  severity: 'success' | 'warning' | 'error' | 'info';
  text: string;
}

const SAVED_FLASH_MS = 2000;

function statusForSaveResult(result: SaveFlowResult): Status {
  if (result.kind === 'invalid-url') {
    return {
      severity: 'error',
      text: 'Enter a valid API base URL (e.g. https://api.example.com).',
    };
  }
  if (result.permission === 'granted') {
    return { severity: 'success', text: 'Saved - API origin access granted.' };
  }
  if (result.permission === 'denied') {
    return {
      severity: 'warning',
      text: `Saved, but access to ${result.origin} was denied - allow it under the extension's Site access or the connection will fail.`,
    };
  }
  return {
    severity: 'warning',
    text: `Saved, but the access prompt failed - allow ${result.origin} under the extension's Site access if the connection fails.`,
  };
}

function requestOriginAccess(origin: string): Promise<boolean> {
  return browser.permissions.request({ origins: [`${origin}/*`] });
}

async function saveSettingsFlow(
  apiBaseUrl: string,
  apiKey: string,
  setSaved: (value: boolean) => void,
  setStatus: (status: Status) => void,
): Promise<void> {
  // The background fetches cross-origin; grant host access for the API origin.
  const result = await runSettingsSave(apiBaseUrl, apiKey, {
    saveSettings,
    requestOriginAccess,
  });
  if (result.kind === 'invalid-url') {
    setStatus(statusForSaveResult(result));
    return;
  }
  setSaved(true);
  setTimeout(() => {
    setSaved(false);
  }, SAVED_FLASH_MS);
  setStatus(statusForSaveResult(result));
}

async function testConnectionFlow(
  apiBaseUrl: string,
  apiKey: string,
  setStatus: (status: Status) => void,
): Promise<void> {
  setStatus({ severity: 'info', text: 'Testing...' });
  try {
    const result = await testConnection({ apiBaseUrl, apiKey });
    setStatus({
      severity: 'success',
      text: `Connected - ${String(result.runs.length)} recent runs.`,
    });
  } catch (err) {
    setStatus({
      severity: 'error',
      text: describeConnectionError(err, apiBaseUrl),
    });
  }
}

function SettingsFields({
  apiBaseUrl,
  apiKey,
  onBaseUrl,
  onApiKey,
}: {
  apiBaseUrl: string;
  apiKey: string;
  onBaseUrl: (value: string) => void;
  onApiKey: (value: string) => void;
}) {
  return (
    <>
      <TextField
        label="API base URL"
        type="url"
        value={apiBaseUrl}
        onChange={(e) => {
          onBaseUrl(e.target.value);
        }}
        placeholder={DEFAULT_API_BASE_URL}
        fullWidth
        margin="normal"
      />
      <TextField
        label="API key"
        type="password"
        value={apiKey}
        onChange={(e) => {
          onApiKey(e.target.value);
        }}
        placeholder="jt_..."
        autoComplete="off"
        fullWidth
        margin="normal"
      />
    </>
  );
}

function StatusAlerts({
  saved,
  status,
}: {
  saved: boolean;
  status: Status | null;
}) {
  return (
    <>
      {saved && (
        <Alert severity="success" sx={{ mt: 2 }}>
          Saved.
        </Alert>
      )}
      {status && (
        <Alert severity={status.severity} sx={{ mt: 2 }}>
          {status.text}
        </Alert>
      )}
    </>
  );
}

function OptionsIntro() {
  return (
    <>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>
        Almost Apply
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        Connect to your job-tracker API. Almost Apply fills Sólides applications
        up to - never including - the final submit. Your Sólides login stays in
        your browser; no credentials are stored here.
      </Alert>
    </>
  );
}

function OptionsView({
  apiBaseUrl,
  apiKey,
  saved,
  status,
  onBaseUrl,
  onApiKey,
  onSave,
  onTest,
}: {
  apiBaseUrl: string;
  apiKey: string;
  saved: boolean;
  status: Status | null;
  onBaseUrl: (value: string) => void;
  onApiKey: (value: string) => void;
  onSave: () => void;
  onTest: () => void;
}) {
  return (
    <Box sx={{ maxWidth: 520, mx: 'auto', p: 3 }}>
      <OptionsIntro />

      <SettingsFields
        apiBaseUrl={apiBaseUrl}
        apiKey={apiKey}
        onBaseUrl={onBaseUrl}
        onApiKey={onApiKey}
      />

      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        <Button variant="contained" onClick={onSave}>
          Save
        </Button>
        <Button variant="outlined" onClick={onTest}>
          Test connection
        </Button>
      </Stack>

      <StatusAlerts saved={saved} status={status} />
    </Box>
  );
}

export default function App() {
  const [apiBaseUrl, setApiBaseUrl] = useState(DEFAULT_API_BASE_URL);
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    void getSettings().then((settings: ExtensionSettings) => {
      setApiBaseUrl(settings.apiBaseUrl);
      setApiKey(settings.apiKey);
    });
  }, []);

  const save = (): Promise<void> =>
    saveSettingsFlow(apiBaseUrl, apiKey, setSaved, setStatus);
  const test = (): Promise<void> =>
    testConnectionFlow(apiBaseUrl, apiKey, setStatus);

  return (
    <OptionsView
      apiBaseUrl={apiBaseUrl}
      apiKey={apiKey}
      saved={saved}
      status={status}
      onBaseUrl={setApiBaseUrl}
      onApiKey={setApiKey}
      onSave={() => void save()}
      onTest={() => void test()}
    />
  );
}
