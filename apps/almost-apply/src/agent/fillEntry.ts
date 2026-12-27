/**
 * Entry for the agent fill bundle (.output/agent-fill.iife.js): installs
 * the start hook and auto-runs the bounded fill once per document,
 * mirroring the content-script `main()` at document_idle. Non-application
 * pages stay inert via the site-registry gate inside runBoundedFill.
 */

import { runBoundedFill } from '../boards/runBoundedFill';

interface AgentFillGlobal {
  almostApplyStartFill?: () => Promise<void>;
}

const scope = globalThis as typeof globalThis & AgentFillGlobal;
scope.almostApplyStartFill = runBoundedFill;

function startFill(): void {
  void runBoundedFill();
}

// document_idle parity: wait for DOMContentLoaded when the init script
// runs at document_start; run immediately on late injections.
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startFill, { once: true });
  } else {
    startFill();
  }
}
