import { appPlaywrightConfig } from '../../config/playwright.base';

export default appPlaywrightConfig({
  baseURL: 'http://localhost:4173',
  snapshotPathTemplate:
    '{testDir}/{testFileName}-snapshots/{arg}-{platform}{ext}',
  // Baselines exist only for win32 (local) and linux (CI container); macOS
  // font rasterization differs, so the visual spec is excluded there at
  // config level rather than skipped inside the test.
  testIgnore:
    process.platform === 'darwin'
      ? ['**/test-fixtures/**', '**/visual.spec.ts']
      : undefined,
  webServer: {
    command:
      'npm run dev --workspace professional-portfolio -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
  },
});
