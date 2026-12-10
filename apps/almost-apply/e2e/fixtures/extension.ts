import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type BrowserContext,
  test as base,
  chromium,
  type Worker,
} from '@playwright/test';
import type { ActiveFill } from '../../src/api/activeFill';
import type { ExtensionSettings } from '../../src/api/settings';

const EXTENSION_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../.output/chrome-mv3',
);

interface ExtensionFixtures {
  extensionContext: BrowserContext;
  serviceWorker: Worker;
  extensionId: string;
}

export const test = base.extend<ExtensionFixtures>({
  extensionContext: async ({ browserName }, use, testInfo) => {
    if (browserName !== 'chromium') {
      throw new Error('almost-apply e2e requires a chromium project');
    }
    const userDataDir = testInfo.outputPath('extension-profile');
    const context = await chromium.launchPersistentContext(userDataDir, {
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${EXTENSION_DIR}`,
        `--load-extension=${EXTENSION_DIR}`,
        // chrome.tabs.create navigations are browser-initiated and bypass
        // context.route - map the board domain to NOTFOUND so tests can
        // never reach the real Solides (route.fulfill still wins for
        // Playwright-initiated navigations).
        '--host-resolver-rules=MAP *.vagas.solides.com.br ~NOTFOUND,MAP vagas.solides.com.br ~NOTFOUND',
      ],
    });
    await use(context);
    await context.close();
  },
  serviceWorker: async ({ extensionContext }, use) => {
    let [worker] = extensionContext.serviceWorkers();
    if (!worker) {
      worker = await extensionContext.waitForEvent('serviceworker');
    }
    await use(worker);
  },
  extensionId: async ({ serviceWorker }, use) => {
    await use(new URL(serviceWorker.url()).host);
  },
});

export { expect } from '@playwright/test';

export async function seedSettings(
  serviceWorker: Worker,
  settings: ExtensionSettings,
): Promise<void> {
  await serviceWorker.evaluate((value: ExtensionSettings) => {
    return self.chrome.storage.local.set({
      'almostApply.settings': value,
    });
  }, settings);
}

export async function seedBoundaries(
  serviceWorker: Worker,
  overrides: Record<string, unknown>,
): Promise<void> {
  await serviceWorker.evaluate((value: Record<string, unknown>) => {
    return self.chrome.storage.local.set({
      'almostApply.boundaries': value,
    });
  }, overrides);
}

export async function seedActiveFill(
  serviceWorker: Worker,
  fill: ActiveFill,
): Promise<void> {
  await serviceWorker.evaluate((value: ActiveFill) => {
    return self.chrome.storage.session.set({
      'almostApply.activeFill': value,
    });
  }, fill);
}

export async function readActiveFill(
  serviceWorker: Worker,
): Promise<ActiveFill | null> {
  const stored = await serviceWorker.evaluate(() => {
    return self.chrome.storage.session.get('almostApply.activeFill');
  });
  return (stored['almostApply.activeFill'] as ActiveFill | undefined) ?? null;
}
