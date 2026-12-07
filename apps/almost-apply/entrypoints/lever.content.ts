import { defineContentScript } from 'wxt/utils/define-content-script';
import { runBoundedFill } from '../src/boards/runBoundedFill';

export default defineContentScript({
  matches: ['https://jobs.lever.co/*', 'https://jobs.eu.lever.co/*'],
  runAt: 'document_idle',
  main() {
    // Site/path gating lives in the boundary registry - non-application
    // pages resolve to no entry and stay inert.
    void runBoundedFill();
  },
});
