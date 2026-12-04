import type { ExtensionSettings } from '../../api/settings';

type PermissionOutcome = 'granted' | 'denied' | 'unavailable';

export interface SaveFlowDeps {
  saveSettings: (settings: ExtensionSettings) => Promise<void>;
  requestOriginAccess: (origin: string) => Promise<boolean>;
}

export type SaveFlowResult =
  | { kind: 'invalid-url' }
  | { kind: 'saved'; origin: string; permission: PermissionOutcome };

export async function runSettingsSave(
  apiBaseUrl: string,
  apiKey: string,
  deps: SaveFlowDeps,
): Promise<SaveFlowResult> {
  let origin: string;
  try {
    origin = new URL(apiBaseUrl).origin;
  } catch {
    return { kind: 'invalid-url' };
  }
  await deps.saveSettings({ apiBaseUrl, apiKey });
  let permission: PermissionOutcome;
  try {
    permission = (await deps.requestOriginAccess(origin))
      ? 'granted'
      : 'denied';
  } catch {
    permission = 'unavailable';
  }
  return { kind: 'saved', origin, permission };
}

export function describeConnectionError(
  err: unknown,
  apiBaseUrl: string,
): string {
  if (err instanceof TypeError) {
    return `Cannot reach ${apiBaseUrl} - check the URL and that Site access is granted for its origin.`;
  }
  return err instanceof Error ? err.message : String(err);
}
