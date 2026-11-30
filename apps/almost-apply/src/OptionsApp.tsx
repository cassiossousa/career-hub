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
import { describeConnectionError, runSettingsSave } from './lib/optionsFlow';

interface Status {
  severity: 'success' | 'warning' | 'error' | 'info';
  text: string;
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

  async function save(): Promise<void> {
    // The background fetches cross-origin; grant host access for the API origin.
    const result = await runSettingsSave(apiBaseUrl, apiKey, {
      saveSettings,
      requestOriginAccess: (origin) =>
        browser.permissions.request({ origins: [`${origin}/*`] }),
    });
    if (result.kind === 'invalid-url') {
      setStatus({
        severity: 'error',
        text: 'Enter a valid API base URL (e.g. https://api.example.com).',
      });
      return;
    }
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
    }, 2000);
    if (result.permission === 'granted') {
      setStatus({
        severity: 'success',
        text: 'Saved — API origin access granted.',
      });
    } else if (result.permission === 'denied') {
      setStatus({
        severity: 'warning',
        text: `Saved, but access to ${result.origin} was denied — allow it under the extension's Site access or the connection will fail.`,
      });
    } else {
      setStatus({
        severity: 'warning',
        text: `Saved, but the access prompt failed — allow ${result.origin} under the extension's Site access if the connection fails.`,
      });
    }
  }

  async function test(): Promise<void> {
    setStatus({ severity: 'info', text: 'Testing…' });
    try {
      const result = await testConnection({ apiBaseUrl, apiKey });
      setStatus({
        severity: 'success',
        text: `Connected — ${String(result.runs.length)} recent runs.`,
      });
    } catch (err) {
      setStatus({
        severity: 'error',
        text: describeConnectionError(err, apiBaseUrl),
      });
    }
  }

  return (
    <Box sx={{ maxWidth: 520, mx: 'auto', p: 3 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>
        Almost Apply
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        Connect to your job-tracker API. Almost Apply fills Sólides applications
        up to — never including — the final submit. Your Sólides login stays in
        your browser; no credentials are stored here.
      </Alert>

      <TextField
        label="API base URL"
        type="url"
        value={apiBaseUrl}
        onChange={(e) => {
          setApiBaseUrl(e.target.value);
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
          setApiKey(e.target.value);
        }}
        placeholder="jt_…"
        autoComplete="off"
        fullWidth
        margin="normal"
      />

      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        <Button variant="contained" onClick={() => void save()}>
          Save
        </Button>
        <Button variant="outlined" onClick={() => void test()}>
          Test connection
        </Button>
      </Stack>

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
    </Box>
  );
}
