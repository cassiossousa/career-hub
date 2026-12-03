import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { runGreenhouseFill } from '../src/driver/greenhouse';
import type { ActiveFill } from '../src/lib/api';

export default defineContentScript({
  matches: [
    'https://job-boards.greenhouse.io/*',
    'https://boards.greenhouse.io/*',
  ],
  runAt: 'document_idle',
  main() {
    void (async () => {
      // Only job application pages drive a fill; board indexes are inert.
      if (!window.location.pathname.includes('/jobs/')) return;
      // storage.session is trusted-context only - ask the background.
      const active = (await browser.runtime.sendMessage({
        type: 'aa:get-active-fill',
      })) as ActiveFill | null;
      if (!active) return;
      const target = new URL(active.plan.applyUrl);
      if (window.location.host !== target.host) return;
      await runGreenhouseFill(active);
    })();
  },
});
