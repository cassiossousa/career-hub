import { appPlaywrightConfig } from '../../config/playwright.base';

export default appPlaywrightConfig({
  baseURL: 'http://localhost:4173',
  snapshotPathTemplate:
    '{testDir}/{testFileName}-snapshots/{arg}-{platform}{ext}',
  webServer: {
    command:
      'npm run dev --workspace professional-portfolio -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
  },
});
