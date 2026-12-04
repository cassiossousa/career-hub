import { defineContentScript } from 'wxt/utils/define-content-script';
import { runBoundedFill } from '../src/lib/runBoundedFill';

export default defineContentScript({
  matches: [
    'https://job-boards.greenhouse.io/*',
    'https://boards.greenhouse.io/*',
  ],
  runAt: 'document_idle',
  main() {
    // Only /jobs/ pages resolve to the greenhouse boundary entry; board
    // indexes stay inert.
    void runBoundedFill();
  },
});
