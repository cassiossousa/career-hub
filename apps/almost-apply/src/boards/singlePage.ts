import type { ActiveFill } from '../api/activeFill';
import type { FillFieldReport } from '../api/types';
import { hasLoginWall } from '../fill/navigation';
import { reportFill, reportSubmitBoundaryBlocker } from '../messaging/report';
import { authorizePageFill } from './boundary';
import { extractSettledFields, fillPageAndReport } from './pageFill';
import type { DriverContext } from './siteRegistry';

const SETTLE_MS = 900;

/** Build a board driver for single-page apply forms; `loginBlocker` is the
 * board-specific blocker message reported on a login wall. Shared flow:
 * login-wall check, settle, submit-boundary permit, fill every extractable
 * field once, report done. Never clicks anything - the submit control stays
 * untouched for the human. */
export function singlePageDriver(loginBlocker: string) {
  return async (active: ActiveFill, ctx: DriverContext): Promise<void> => {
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

    const fields = await extractSettledFields(SETTLE_MS);

    // Hard gate: no verified submit boundary => no fills at all.
    const permit = authorizePageFill(ctx.entry, ctx.spec, document);
    if (!permit) {
      await reportSubmitBoundaryBlocker(
        active,
        { filled, missed, pageCount: 0 },
        ctx.entry.siteId,
      );
      return;
    }

    await fillPageAndReport({
      active,
      ctx,
      permit,
      fields,
      filled,
      missed,
      done: true,
      pageCount: 1,
    });
  };
}
