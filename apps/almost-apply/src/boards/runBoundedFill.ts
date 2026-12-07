/**
 * Content-script orchestration: resolve the site boundary for the current
 * page, fetch the active fill, and dispatch to the site's driver. Every
 * bail-out path is inert or reports a blocker - nothing fills without a
 * defined, verified submit boundary.
 */

import { browser } from 'wxt/browser';
import type { ActiveFill } from '../api/activeFill';
import { reportFill } from '../messaging/report';
import { resolveSiteForUrl } from './boundary';
import { effectiveSpec, getBoundaryOverrides } from './boundaryStore';
import { runGreenhouseFill } from './greenhouse/driver';
import { runLeverFill } from './lever/driver';
import type {
  DriverContext,
  SiteDriverId,
  SubmitBoundarySpec,
} from './siteRegistry';
import { runSolidesFill } from './solides/driver';
import { runWorkableFill } from './workable/driver';

const DRIVERS: Record<
  SiteDriverId,
  (active: ActiveFill, ctx: DriverContext) => Promise<void>
> = {
  solides: runSolidesFill,
  lever: runLeverFill,
  workable: runWorkableFill,
  greenhouse: runGreenhouseFill,
};

async function getActiveFill(): Promise<ActiveFill | null> {
  // storage.session is trusted-context only - ask the background.
  const active: unknown = await browser.runtime.sendMessage({
    type: 'aa:get-active-fill',
  });
  return active as ActiveFill | null;
}

function blockerSpecMessage(siteId: string): string {
  return `no submit boundary defined for ${siteId} - autofill blocked`;
}

/** Entry point for every content script; safe to call on any page. */
export async function runBoundedFill(): Promise<void> {
  // Cheap gate first: non-application pages never even message the bg.
  const entry = resolveSiteForUrl(window.location.href);
  if (!entry) return;

  const active = await getActiveFill();
  if (!active) return;

  // The fill only runs on the exact host the plan points at.
  let targetHost: string;
  try {
    targetHost = new URL(active.plan.applyUrl).host;
  } catch {
    return;
  }
  if (window.location.host !== targetHost) return;

  const spec: SubmitBoundarySpec | null = effectiveSpec(
    entry,
    await getBoundaryOverrides(),
  );
  if (!spec) {
    await reportFill(active, {
      filled: [],
      missed: [],
      done: false,
      blocker: blockerSpecMessage(entry.siteId),
      pageCount: 0,
    });
    return;
  }

  await DRIVERS[entry.driver](active, { entry, spec });
}
