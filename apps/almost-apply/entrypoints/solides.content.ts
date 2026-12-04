import { defineContentScript } from 'wxt/utils/define-content-script';
import { runBoundedFill } from '../src/boards/runBoundedFill';

export default defineContentScript({
  matches: ['https://*.vagas.solides.com.br/*'],
  runAt: 'document_idle',
  main() {
    // Site/path gating lives in the boundary registry - non-application
    // pages (vaga listings etc.) resolve to no entry and stay inert.
    void runBoundedFill();
  },
});
