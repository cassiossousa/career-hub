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

interface Status {
  severity: 'success' | 'error' | 'info';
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
    await saveSettings({ apiBaseUrl, apiKey });
    // The background fetches cross-origin; grant host access for the API origin.
    try {
      const origin = new URL(apiBaseUrl).origin;
      const granted = await browser.permissions.request({
        origins: [`${origin}/*`],
      });
      setStatus(
        granted
          ? { severity: 'success', text: 'Saved — API origin access granted.' }
          : {
              severity: 'error',
              text: 'Saved, but host permission was denied — connection may fail.',
            },
      );
    } catch {
      setStatus({ severity: 'success', text: 'Saved.' });
    }
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
    }, 2000);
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
        text: err instanceof Error ? err.message : String(err),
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
