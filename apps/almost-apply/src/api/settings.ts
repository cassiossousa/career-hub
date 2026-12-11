import { browser } from 'wxt/browser';

/** @public - exported for specs; read/written via getSettings/saveSettings. */
export const SETTINGS_KEY = 'almostApply.settings';

export const DEFAULT_API_BASE_URL = 'http://localhost:8000';

export interface ExtensionSettings {
  apiBaseUrl: string;
  apiKey: string;
}

export async function getSettings(): Promise<ExtensionSettings> {
  const stored =
    await browser.storage.local.get<Record<string, ExtensionSettings>>(
      SETTINGS_KEY,
    );
  return {
    apiBaseUrl: stored[SETTINGS_KEY]?.apiBaseUrl ?? DEFAULT_API_BASE_URL,
    apiKey: stored[SETTINGS_KEY]?.apiKey ?? '',
  };
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
}
