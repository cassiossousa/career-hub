// jest.mock must live in each spec file (hoisted per-module).
jest.mock('wxt/browser', () => ({
  browser: {
    permissions: {
      request: jest.fn(),
    },
  },
}));

jest.mock('../../api/client', () => ({
  testConnection: jest.fn(),
}));

jest.mock('../../api/settings', () => ({
  saveSettings: jest.fn(),
}));

import { browser } from 'wxt/browser';
import { testConnection } from '../../api/client';
import { saveSettings } from '../../api/settings';
import {
  type Status,
  saveSettingsFlow,
  testConnectionFlow,
} from './optionsSaves';

const permissionsRequest = browser.permissions.request as jest.Mock;
const saveSettingsMock = saveSettings as jest.Mock;
const testConnectionMock = testConnection as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  saveSettingsMock.mockResolvedValue(undefined);
  permissionsRequest.mockResolvedValue(true);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('saveSettingsFlow', () => {
  it('reports an error and skips saving on an invalid URL', async () => {
    const setSaved = jest.fn();
    const setStatus = jest.fn();
    await saveSettingsFlow('not a url', 'key', setSaved, setStatus);
    expect(setStatus).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
    expect(saveSettingsMock).not.toHaveBeenCalled();
    expect(setSaved).not.toHaveBeenCalled();
  });

  it('saves, flashes the saved flag, and reports granted access', async () => {
    const setSaved = jest.fn();
    const setStatus = jest.fn();
    await saveSettingsFlow(
      'https://api.example.com',
      'key',
      setSaved,
      setStatus,
    );
    expect(saveSettingsMock).toHaveBeenCalled();
    expect(setSaved).toHaveBeenCalledWith(true);
    expect(setStatus).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
    jest.advanceTimersByTime(2000);
    expect(setSaved).toHaveBeenLastCalledWith(false);
  });

  it('warns when origin permission is denied', async () => {
    permissionsRequest.mockResolvedValue(false);
    const setSaved = jest.fn();
    const setStatus = jest.fn();
    await saveSettingsFlow(
      'https://api.example.com',
      'key',
      setSaved,
      setStatus,
    );
    expect(setStatus).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warning' }),
    );
  });
});

describe('testConnectionFlow', () => {
  it('reports the run count on success', async () => {
    testConnectionMock.mockResolvedValue({ runs: [{}, {}] });
    const setStatus: jest.MockedFunction<(status: Status) => void> = jest.fn();
    await testConnectionFlow('https://api.example.com', 'key', setStatus);
    const last = setStatus.mock.calls.at(-1)?.[0];
    expect(last?.severity).toBe('success');
    expect(last?.text).toContain('2 recent runs');
  });

  it('reports an error status when the connection fails', async () => {
    testConnectionMock.mockRejectedValue(new Error('boom'));
    const setStatus = jest.fn();
    await testConnectionFlow('https://api.example.com', 'key', setStatus);
    expect(setStatus).toHaveBeenLastCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });
});
