import type { ExtensionSettings } from '../../api/settings';
import {
  describeConnectionError,
  runSettingsSave,
  type SaveFlowDeps,
} from './optionsFlow';

function makeDeps(overrides: Partial<SaveFlowDeps> = {}) {
  const saveSettings = jest
    .fn<Promise<void>, [ExtensionSettings]>()
    .mockResolvedValue(undefined);
  const requestOriginAccess = jest
    .fn<Promise<boolean>, [string]>()
    .mockResolvedValue(true);
  const deps: SaveFlowDeps = {
    saveSettings,
    requestOriginAccess,
    ...overrides,
  };
  return { deps, saveSettings, requestOriginAccess };
}

const API_BASE_URL = 'https://api.example.com';
const API_BASE_URL_SLASHED = `${API_BASE_URL}/`;

describe('runSettingsSave - url validation and persistence', () => {
  it('returns invalid-url and never persists when the URL does not parse', async () => {
    const { deps, saveSettings, requestOriginAccess } = makeDeps();
    const result = await runSettingsSave('not a url', 'key', deps);
    expect(result).toEqual({ kind: 'invalid-url' });
    expect(saveSettings).not.toHaveBeenCalled();
    expect(requestOriginAccess).not.toHaveBeenCalled();
  });

  it('persists settings and reports granted when the origin request succeeds', async () => {
    const { deps, saveSettings, requestOriginAccess } = makeDeps();
    const result = await runSettingsSave(API_BASE_URL_SLASHED, 'secret', deps);
    expect(saveSettings).toHaveBeenCalledWith({
      apiBaseUrl: API_BASE_URL_SLASHED,
      apiKey: 'secret',
    });
    expect(requestOriginAccess).toHaveBeenCalledWith(API_BASE_URL);
    expect(result).toEqual({
      kind: 'saved',
      origin: API_BASE_URL,
      permission: 'granted',
    });
  });
});

describe('runSettingsSave - permission outcomes', () => {
  it('reports denied when the user refuses the origin request', async () => {
    const { deps } = makeDeps({
      requestOriginAccess: jest
        .fn<Promise<boolean>, [string]>()
        .mockResolvedValue(false),
    });
    const result = await runSettingsSave('http://localhost:8000', 'k', deps);
    expect(result).toEqual({
      kind: 'saved',
      origin: 'http://localhost:8000',
      permission: 'denied',
    });
  });

  it('reports unavailable instead of silently succeeding when the permission request throws', async () => {
    const { deps } = makeDeps({
      requestOriginAccess: jest
        .fn<Promise<boolean>, [string]>()
        .mockRejectedValue(new Error('no user gesture')),
    });
    const result = await runSettingsSave(API_BASE_URL, 'k', deps);
    expect(result).toEqual({
      kind: 'saved',
      origin: API_BASE_URL,
      permission: 'unavailable',
    });
  });
});

describe('describeConnectionError', () => {
  it('turns fetch TypeErrors into an actionable site-access hint', () => {
    expect(
      describeConnectionError(
        new TypeError('Failed to fetch'),
        'https://api.example.com',
      ),
    ).toBe(
      'Cannot reach https://api.example.com - check the URL and that Site access is granted for its origin.',
    );
  });

  it('passes through Error messages', () => {
    expect(describeConnectionError(new Error('401 Unauthorized'), 'x')).toBe(
      '401 Unauthorized',
    );
  });

  it('stringifies non-error values', () => {
    expect(describeConnectionError('boom', 'x')).toBe('boom');
    expect(describeConnectionError(42, 'x')).toBe('42');
  });
});
