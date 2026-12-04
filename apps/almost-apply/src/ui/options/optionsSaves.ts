import { browser } from 'wxt/browser';
import { testConnection } from '../../api/client';
import { saveSettings } from '../../api/settings';
import {
  describeConnectionError,
  runSettingsSave,
  type SaveFlowResult,
} from './optionsFlow';

export interface Status {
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

export async function saveSettingsFlow(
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

export async function testConnectionFlow(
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
  } catch (error) {
    setStatus({
      severity: 'error',
      text: describeConnectionError(error, apiBaseUrl),
    });
  }
}
