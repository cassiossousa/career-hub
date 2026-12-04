import { reportFill } from '../lib/aaReport';
import type { ActiveFill } from '../lib/api';
import { authorizePageFill } from '../lib/boundary';
import { extractFields } from '../lib/domFields';
import { fillFields } from '../lib/fillAnswers';
import { hasLoginWall } from '../lib/fillEngine';
import type { FillFieldReport } from '../lib/types';
import type { DriverContext } from './solides';

const SETTLE_MS = 900;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Greenhouse job-boards apply form is a single page: verify the submit
 * boundary, fill every extractable field once, then report done. Never
 * clicks anything - "Apply"/"Submit application" stay untouched for the
 * human.
 */
export async function runGreenhouseFill(
  active: ActiveFill,
  ctx: DriverContext,
): Promise<void> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];

  if (hasLoginWall()) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: 'login required - sign in to Greenhouse, then retry the fill',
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
