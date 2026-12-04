/**
 * Claim pre-flight: refuse to claim a fill whose applyUrl has no defined
 * submit boundary. Runs in the background (trusted context) before the
 * fill-claim POST, so unsupported sites never open a tab or transition
 * the run out of awaiting_fill.
 */

import type { ApplyFillPlan } from '../api/types';
import { resolveSiteForUrl } from './boundary';
import { effectiveSpec, getBoundaryOverrides } from './boundaryStore';

export async function assertFillAllowed(plan: ApplyFillPlan): Promise<void> {
  const entry = resolveSiteForUrl(plan.applyUrl);
  const spec = entry
    ? effectiveSpec(entry, await getBoundaryOverrides())
    : null;
  if (!entry || !spec) {
    let host = plan.applyUrl;
    try {
      host = new URL(plan.applyUrl).host;
    } catch {
      // keep the raw applyUrl in the message
    }
    throw new Error(`no submit boundary defined for ${host}`);
  }
}
