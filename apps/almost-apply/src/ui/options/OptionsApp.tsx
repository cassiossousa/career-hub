import {
  Alert,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import {
  DEFAULT_API_BASE_URL,
  type ExtensionSettings,
  getSettings,
} from '../../api/settings';
import { BoundarySettings } from './BoundarySettings';
import {
  type Status,
  saveSettingsFlow,
  testConnectionFlow,
} from './optionsSaves';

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
        data-agent-id="input-api-base-url"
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
        data-agent-id="input-api-key"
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

function OptionsActions({
  onSave,
  onTest,
}: {
  onSave: () => void;
  onTest: () => void;
}) {
  return (
    <>
      <Button variant="contained" onClick={onSave} data-agent-id="button-save">
        Save
      </Button>
      <Button
        variant="outlined"
        onClick={onTest}
        data-agent-id="button-test-connection"
      >
        Test connection
      </Button>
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
        <OptionsActions onSave={onSave} onTest={onTest} />
      </Stack>

      <StatusAlerts saved={saved} status={status} />

      <BoundarySettings />
    </Box>
  );
}

export function App() {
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
