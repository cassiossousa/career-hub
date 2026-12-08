import type { PlaywrightTestConfig } from '@playwright/test';
import { defineConfig } from '@playwright/test';

export interface AppPlaywrightOptions {
  baseURL?: string;
  timeout?: number;
  snapshotPathTemplate?: string;
  testIgnore?: PlaywrightTestConfig['testIgnore'];
  webServer?: {
    command: string;
    url: string;
    env?: Record<string, string>;
  };
}

/** Shared Playwright baseline for the app e2e suites (job-tracker,
 * professional-portfolio, almost-apply). App configs pass only what
 * differs: port, dev command, snapshot template, extra env. */
export function appPlaywrightConfig({
  baseURL,
  timeout,
  snapshotPathTemplate,
  testIgnore,
  webServer,
}: AppPlaywrightOptions): PlaywrightTestConfig {
  return defineConfig({
    testDir: './e2e',
    testMatch: '**/*.spec.ts',
    fullyParallel: true,
    retries: process.env.CI ? 1 : 0,
    ...(timeout === undefined ? {} : { timeout }),
    reporter: [['list'], ['html', { open: 'never' }]],
    ...(snapshotPathTemplate === undefined ? {} : { snapshotPathTemplate }),
    ...(testIgnore === undefined ? {} : { testIgnore }),
    use: {
      ...(baseURL === undefined ? {} : { baseURL }),
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure',
      video: 'retain-on-failure',
    },
    ...(webServer === undefined
      ? {}
      : {
          webServer: {
            command: webServer.command,
            url: webServer.url,
            ...(webServer.env === undefined ? {} : { env: webServer.env }),
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
          },
        }),
  });
}
