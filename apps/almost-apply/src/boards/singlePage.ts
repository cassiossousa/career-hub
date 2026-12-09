import type { ActiveFill } from '../api/activeFill';
import type { FillFieldReport } from '../api/types';
import { fillFields } from '../fill/answers';
import { extractFields } from '../fill/fields';
import { hasLoginWall } from '../fill/navigation';
import { reportFill } from '../messaging/report';
import { authorizePageFill } from './boundary';
import type { DriverContext } from './siteRegistry';

const SETTLE_MS = 900;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Shared flow for single-page apply forms: login-wall check, settle,
 * submit-boundary permit, fill every extractable field once, report done.
 * Never clicks anything - the submit control stays untouched for the
 * human. `loginBlocker` is the board-specific blocker message.
 */
export async function runSinglePageFill(
  active: ActiveFill,
  ctx: DriverContext,
  loginBlocker: string,
): Promise<void> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];

  if (hasLoginWall()) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: loginBlocker,
      pageCount: 0,
    });
    return;
  }

  // The form renders below the fold; give late-mounted fields a moment.
  await sleep(SETTLE_MS);

  // Hard gate: no verified submit boundary => no fills at all.
  const permit = authorizePageFill(ctx.entry, ctx.spec, document);
  if (!permit) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: `submit boundary not found on ${ctx.entry.siteId} - refusing to fill`,
      pageCount: 0,
    });
    return;
  }

  const fields = extractFields();
  await fillFields(fields, {
    active,
    grant: { permit, spec: ctx.spec },
    filled,
    missed,
  });

  await reportFill(active, { filled, missed, done: true, pageCount: 1 });
}

/** Build a board driver for single-page apply forms; `loginBlocker` is the
 * board-specific blocker message reported on a login wall. */
export function singlePageDriver(loginBlocker: string) {
  return (active: ActiveFill, ctx: DriverContext): Promise<void> =>
    runSinglePageFill(active, ctx, loginBlocker);
}
