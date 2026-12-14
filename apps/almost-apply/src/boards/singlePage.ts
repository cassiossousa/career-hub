import type { ActiveFill } from '../api/activeFill';
import type { FillFieldReport } from '../api/types';
import { fillFields } from '../fill/answers';
import { extractFields } from '../fill/fields';
import { hasLoginWall } from '../fill/navigation';
import { reportFill, reportSubmitBoundaryBlocker } from '../messaging/report';
import { authorizePageFill } from './boundary';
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

    // The form renders below the fold; give late-mounted fields a moment.
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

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

    const fields = extractFields();
    await fillFields(fields, {
      active,
      grant: { permit, spec: ctx.spec },
      filled,
      missed,
    });

    await reportFill(active, { filled, missed, done: true, pageCount: 1 });
  };
}
