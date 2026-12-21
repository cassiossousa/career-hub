/**
 * Content-script orchestration: resolve the site boundary for the current
 * page, fetch the active fill, and dispatch to the site's driver. Every
 * bail-out path is inert or reports a blocker - nothing fills without a
 * defined, verified submit boundary.
 */

import { browser } from 'wxt/browser';
import type { ActiveFill } from '../api/activeFill';
import { reportFill } from '../messaging/report';
import { runAshbyFill } from './ashby/driver';
import { resolveSiteForUrl } from './boundary';
import { effectiveSpec, getBoundaryOverrides } from './boundaryStore';
import { runGreenhouseFill } from './greenhouse/driver';
import { runLeverFill } from './lever/driver';
import {
  type DriverContext,
  SITE_DRIVER_IDS,
  type SiteDriverId,
  type SubmitBoundarySpec,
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
  ashby: runAshbyFill,
};

// Every scaffolded board id must resolve to a driver; fails loudly at load
// if SITE_DRIVER_IDS and DRIVERS drift apart.
for (const id of SITE_DRIVER_IDS) {
  if (!(id in DRIVERS)) {
    throw new Error(`almost-apply: no driver registered for '${id}'`);
  }
}

/** Entry point for every content script; safe to call on any page. */
export async function runBoundedFill(): Promise<void> {
  // Cheap gate first: non-application pages never even message the bg.
  const entry = resolveSiteForUrl(window.location.href);
  if (!entry) return;

  // storage.session is trusted-context only - ask the background.
  const response: unknown = await browser.runtime.sendMessage({
    type: 'aa:get-active-fill',
  });
  if (!response) return;
  const active = response as ActiveFill;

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
      blocker: `no submit boundary defined for ${entry.siteId} - autofill blocked`,
      pageCount: 0,
    });
    return;
  }

  await DRIVERS[entry.driver](active, { entry, spec });
}
