import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { runSolidesFill } from '../src/driver/solides';
import type { ActiveFill } from '../src/lib/api';

export default defineContentScript({
  matches: ['https://*.vagas.solides.com.br/*'],
  runAt: 'document_idle',
  main() {
    void (async () => {
      // Only the candidatura wizard drives a fill; vaga pages are inert.
      if (!window.location.pathname.startsWith('/curriculo')) return;
      // storage.session is trusted-context only - ask the background.
      const active = (await browser.runtime.sendMessage({
        type: 'aa:get-active-fill',
      })) as ActiveFill | null;
      if (!active) return;
      const target = new URL(active.plan.applyUrl);
      if (window.location.host !== target.host) return;
      await runSolidesFill(active);
    })();
  },
});
