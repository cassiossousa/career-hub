import { appPlaywrightConfig } from '../../config/playwright.base';

export default appPlaywrightConfig({
  baseURL: 'http://localhost:4174',
  webServer: {
    command: 'npm run dev --workspace job-tracker -- --port 4174 --strictPort',
    url: 'http://localhost:4174',
    // E2E must always run against MSW demo data - a developer's `.env.local`
    // may enable live mode (VITE_MOCK_API=false), which hangs the suite.
    // Process env wins over .env files in Vite.
    env: { VITE_MOCK_API: 'true' },
  },
});
